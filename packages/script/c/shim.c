/* The script engine, driven as a state machine: a tool call made by the script
 * comes back to the caller as a payload, and the caller resumes with its answer.
 * Nothing calls from C into Blood. */
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#include "quickjs.h"

#define STATE_DONE 0
#define STATE_CALL 1
#define STATE_ERROR 2
#define STATE_TIMEOUT 3
#define STATE_TOO_MANY_CALLS 4

#define OUTPUT_KEEP (256u * 1024u)
#define QUEUED_KEEP (4u * 1024u * 1024u)
#define STACK_LIMIT (256u * 1024u)

typedef struct {
    char *p;
    size_t len, cap;
} Buf;

typedef struct Call {
    struct Call *next;
    JSValue resolve, reject;
    Buf text; /* "name\n<arguments as JSON>" */
} Call;

typedef struct {
    JSRuntime *rt;
    JSContext *ctx;
    JSValue promise;
    Call *head, *tail, *current;
    Buf out, payload;
    uint64_t used_ns, limit_ns, entered_ns;
    size_t queued;
    uint32_t calls, max_calls;
    int timed_out, too_many;
} Vm;

static uint64_t now_ns(void) {
    struct timespec ts;
    timespec_get(&ts, TIME_UTC);
    return (uint64_t)ts.tv_sec * 1000000000u + (uint64_t)ts.tv_nsec;
}

static int buf_add(Buf *b, const char *s, size_t n) {
    if (b->len + n > b->cap) {
        size_t cap = b->cap ? b->cap : 256;
        while (cap < b->len + n) cap *= 2;
        char *p = realloc(b->p, cap);
        if (!p) return 0;
        b->p = p;
        b->cap = cap;
    }
    if (n) memcpy(b->p + b->len, s, n);
    b->len += n;
    return 1;
}

static void call_free(Vm *vm, Call *c) {
    if (!c) return;
    JS_FreeValue(vm->ctx, c->resolve);
    JS_FreeValue(vm->ctx, c->reject);
    free(c->text.p);
    free(c);
}

static int interrupt(JSContext *ctx, void *opaque) {
    Vm *vm = opaque;
    (void)ctx;
    if (vm->used_ns + (now_ns() - vm->entered_ns) > vm->limit_ns) vm->timed_out = 1;
    return vm->timed_out;
}

static JSValue native_call(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    Vm *vm = JS_GetContextOpaque(ctx);
    (void)self;
    if (argc < 2) return JS_ThrowTypeError(ctx, "a tool call needs a name and arguments");
    if (vm->calls >= vm->max_calls) {
        vm->too_many = 1;
        return JS_ThrowRangeError(ctx, "too many tool calls in one script");
    }
    size_t name_len, args_len;
    const char *name = JS_ToCStringLen(ctx, &name_len, argv[0]);
    if (!name) return JS_EXCEPTION;
    const char *args = JS_ToCStringLen(ctx, &args_len, argv[1]);
    if (!args) {
        JS_FreeCString(ctx, name);
        return JS_EXCEPTION;
    }
    Call *c = NULL;
    if (vm->queued + name_len + args_len < QUEUED_KEEP) c = calloc(1, sizeof *c);
    if (c && !(buf_add(&c->text, name, name_len) && buf_add(&c->text, "\n", 1) && buf_add(&c->text, args, args_len))) {
        free(c->text.p);
        free(c);
        c = NULL;
    }
    JS_FreeCString(ctx, name);
    JS_FreeCString(ctx, args);
    if (!c) return JS_ThrowRangeError(ctx, "the tool call arguments are too large");
    JSValue funcs[2];
    JSValue promise = JS_NewPromiseCapability(ctx, funcs);
    if (JS_IsException(promise)) {
        free(c->text.p);
        free(c);
        return promise;
    }
    c->resolve = funcs[0];
    c->reject = funcs[1];
    vm->calls++;
    vm->queued += c->text.len;
    if (vm->tail) vm->tail->next = c;
    else vm->head = c;
    vm->tail = c;
    return promise;
}

static void add_output(Vm *vm, const char *s, size_t n) {
    size_t room = vm->out.len < OUTPUT_KEEP ? OUTPUT_KEEP - vm->out.len : 0;
    buf_add(&vm->out, s, n < room ? n : room);
}

static JSValue native_print(JSContext *ctx, JSValueConst self, int argc, JSValueConst *argv) {
    Vm *vm = JS_GetContextOpaque(ctx);
    (void)self;
    if (argc < 1) return JS_UNDEFINED;
    size_t n;
    const char *s = JS_ToCStringLen(ctx, &n, argv[0]);
    if (!s) return JS_EXCEPTION;
    add_output(vm, s, n);
    add_output(vm, "\n", 1);
    JS_FreeCString(ctx, s);
    return JS_UNDEFINED;
}

static const char *PRELUDE =
    "((call, write, names) => {\n"
    "  const show = v => typeof v === 'string' ? v\n"
    "    : v instanceof Error ? String(v) : (JSON.stringify(v, null, 1) ?? String(v));\n"
    "  const print = (...a) => { write(a.map(show).join(' ')); };\n"
    "  globalThis.print = print;\n"
    "  globalThis.console = Object.freeze({ log: print, info: print, warn: print, error: print });\n"
    "  globalThis.vein = Object.freeze(Object.fromEntries(names.split(',').filter(n => n)\n"
    "    .map(n => [n, a => call(n, JSON.stringify(a === undefined ? {} : a))])));\n"
    "})";

static void set_payload_value(Vm *vm, JSValueConst v) {
    size_t n;
    const char *s = JS_ToCStringLen(vm->ctx, &n, v);
    vm->payload.len = 0;
    if (s) {
        buf_add(&vm->payload, s, n);
        JS_FreeCString(vm->ctx, s);
    } else {
        JS_FreeValue(vm->ctx, JS_GetException(vm->ctx));
        buf_add(&vm->payload, "the error cannot be shown", 25);
    }
}

static void set_payload(Vm *vm, const char *s) {
    vm->payload.len = 0;
    buf_add(&vm->payload, s, strlen(s));
}

/* The error, then where in the script it happened. */
static void set_payload_error(Vm *vm, JSValueConst error) {
    /* With no memory left to build an error object, QuickJS throws null. */
    if (JS_IsNull(error)) {
        set_payload(vm, "InternalError: out of memory");
        return;
    }
    set_payload_value(vm, error);
    if (!JS_IsObject(error)) return;
    JSValue stack = JS_GetPropertyStr(vm->ctx, error, "stack");
    if (JS_IsString(stack)) {
        size_t n;
        const char *s = JS_ToCStringLen(vm->ctx, &n, stack);
        if (s) {
            buf_add(&vm->payload, "\n", 1);
            buf_add(&vm->payload, s, n);
            JS_FreeCString(vm->ctx, s);
        }
    }
    JS_FreeValue(vm->ctx, stack);
}

static void finish_output(Vm *vm, JSValueConst result) {
    if (!JS_IsUndefined(result)) {
        JSValue text = JS_IsString(result) ? JS_DupValue(vm->ctx, result)
                                           : JS_JSONStringify(vm->ctx, result, JS_UNDEFINED, JS_NewInt32(vm->ctx, 1));
        if (JS_IsString(text)) {
            size_t n;
            const char *s = JS_ToCStringLen(vm->ctx, &n, text);
            if (s) {
                add_output(vm, s, n);
                JS_FreeCString(vm->ctx, s);
            }
        } else if (JS_IsException(text)) {
            JS_FreeValue(vm->ctx, JS_GetException(vm->ctx));
        }
        JS_FreeValue(vm->ctx, text);
    }
    vm->payload.len = 0;
    buf_add(&vm->payload, vm->out.p, vm->out.len);
}

/* Runs the script until it needs a tool, ends or fails. */
static uint32_t pump(Vm *vm) {
    for (;;) {
        if (vm->timed_out) return STATE_TIMEOUT;
        if (vm->too_many) return STATE_TOO_MANY_CALLS;
        JSContext *job_ctx;
        int ran = JS_ExecutePendingJob(vm->rt, &job_ctx);
        if (ran > 0) continue;
        if (ran < 0) {
            JSValue error = JS_GetException(job_ctx);
            set_payload_error(vm, error);
            JS_FreeValue(job_ctx, error);
            return vm->timed_out ? STATE_TIMEOUT : STATE_ERROR;
        }
        JSPromiseStateEnum state = JS_PromiseState(vm->ctx, vm->promise);
        if (state == JS_PROMISE_REJECTED) {
            JSValue error = JS_PromiseResult(vm->ctx, vm->promise);
            set_payload_error(vm, error);
            JS_FreeValue(vm->ctx, error);
            return STATE_ERROR;
        }
        if (vm->head) {
            vm->current = vm->head;
            vm->head = vm->current->next;
            if (!vm->head) vm->tail = NULL;
            vm->queued -= vm->current->text.len;
            vm->payload.len = 0;
            buf_add(&vm->payload, vm->current->text.p, vm->current->text.len);
            return STATE_CALL;
        }
        if (state == JS_PROMISE_FULFILLED) {
            JSValue result = JS_PromiseResult(vm->ctx, vm->promise);
            finish_output(vm, result);
            JS_FreeValue(vm->ctx, result);
            return vm->timed_out ? STATE_TIMEOUT : STATE_DONE;
        }
        set_payload(vm, "the script is waiting on a promise that never settles");
        return STATE_ERROR;
    }
}

static void enter(Vm *vm) {
    vm->entered_ns = now_ns();
}

/* A script that fails keeps what it had printed: it says how far it got. */
static uint32_t leave(Vm *vm, uint32_t state) {
    vm->used_ns += now_ns() - vm->entered_ns;
    if (state == STATE_TIMEOUT || state == STATE_TOO_MANY_CALLS) vm->payload.len = 0;
    if (state >= STATE_ERROR) {
        Buf all = {0};
        buf_add(&all, vm->out.p, vm->out.len);
        buf_add(&all, vm->payload.p, vm->payload.len);
        free(vm->payload.p);
        vm->payload = all;
    }
    return state;
}

uint64_t vein_js_new(uint64_t memory_bytes, uint64_t time_ms, uint32_t max_calls) {
    Vm *vm = calloc(1, sizeof *vm);
    if (!vm) return 0;
    vm->rt = JS_NewRuntime();
    if (!vm->rt) {
        free(vm);
        return 0;
    }
    JS_SetMemoryLimit(vm->rt, (size_t)memory_bytes);
    JS_SetMaxStackSize(vm->rt, STACK_LIMIT);
    vm->ctx = JS_NewContext(vm->rt);
    if (!vm->ctx) {
        JS_FreeRuntime(vm->rt);
        free(vm);
        return 0;
    }
    vm->promise = JS_UNDEFINED;
    vm->limit_ns = time_ms * 1000000u;
    vm->max_calls = max_calls;
    JS_SetContextOpaque(vm->ctx, vm);
    JS_SetInterruptHandler(vm->rt, interrupt, vm);
    return (uint64_t)(uintptr_t)vm;
}

static int install(Vm *vm, const char *names, size_t names_len) {
    JSValue setup = JS_Eval(vm->ctx, PRELUDE, strlen(PRELUDE), "prelude", JS_EVAL_TYPE_GLOBAL);
    if (JS_IsException(setup)) return 0;
    JSValue args[3];
    args[0] = JS_NewCFunction(vm->ctx, native_call, "call", 2);
    args[1] = JS_NewCFunction(vm->ctx, native_print, "write", 1);
    args[2] = JS_NewStringLen(vm->ctx, names, names_len);
    JSValue done = JS_Call(vm->ctx, setup, JS_UNDEFINED, 3, (JSValueConst *)args);
    int ok = !JS_IsException(done);
    JS_FreeValue(vm->ctx, done);
    JS_FreeValue(vm->ctx, setup);
    for (int i = 0; i < 3; i++) JS_FreeValue(vm->ctx, args[i]);
    return ok;
}

uint32_t vein_js_start(uint64_t handle, const uint8_t *names, size_t names_len, const uint8_t *source, size_t source_len) {
    Vm *vm = (Vm *)(uintptr_t)handle;
    JS_UpdateStackTop(vm->rt);
    enter(vm);
    Buf code = {0};
    const char *open = "(async () => {", *close = "\n})()";
    /* The opening stays on the script's first line so that error line numbers match the source. */
    if (!install(vm, (const char *)names, names_len) || !buf_add(&code, open, strlen(open)) ||
        !buf_add(&code, (const char *)source, source_len) || !buf_add(&code, close, strlen(close) + 1)) {
        free(code.p);
        set_payload(vm, "the script engine could not start");
        return leave(vm, STATE_ERROR);
    }
    vm->promise = JS_Eval(vm->ctx, code.p, code.len - 1, "script", JS_EVAL_TYPE_GLOBAL);
    free(code.p);
    if (JS_IsException(vm->promise)) {
        vm->promise = JS_UNDEFINED;
        JSValue error = JS_GetException(vm->ctx);
        set_payload_error(vm, error);
        JS_FreeValue(vm->ctx, error);
        return leave(vm, vm->timed_out ? STATE_TIMEOUT : STATE_ERROR);
    }
    return leave(vm, pump(vm));
}

uint32_t vein_js_resume(uint64_t handle, const uint8_t *text, size_t len, uint32_t failed) {
    Vm *vm = (Vm *)(uintptr_t)handle;
    Call *c = vm->current;
    if (!c) {
        set_payload(vm, "there is no tool call to answer");
        return STATE_ERROR;
    }
    vm->current = NULL;
    JS_UpdateStackTop(vm->rt);
    enter(vm);
    JSValue value;
    if (failed) {
        value = JS_NewError(vm->ctx);
        JS_DefinePropertyValueStr(vm->ctx, value, "message", JS_NewStringLen(vm->ctx, (const char *)text, len),
                                  JS_PROP_C_W_E);
    } else {
        value = JS_NewStringLen(vm->ctx, (const char *)text, len);
    }
    if (JS_IsException(value)) {
        JSValue error = JS_GetException(vm->ctx);
        set_payload_error(vm, error);
        JS_FreeValue(vm->ctx, error);
        call_free(vm, c);
        return leave(vm, STATE_ERROR);
    }
    JSValue done = JS_Call(vm->ctx, failed ? c->reject : c->resolve, JS_UNDEFINED, 1, (JSValueConst *)&value);
    JS_FreeValue(vm->ctx, done);
    JS_FreeValue(vm->ctx, value);
    call_free(vm, c);
    return leave(vm, pump(vm));
}

size_t vein_js_len(uint64_t handle) {
    return ((Vm *)(uintptr_t)handle)->payload.len;
}

size_t vein_js_copy(uint64_t handle, uint8_t *out, size_t cap) {
    Vm *vm = (Vm *)(uintptr_t)handle;
    size_t n = vm->payload.len < cap ? vm->payload.len : cap;
    if (n) memcpy(out, vm->payload.p, n);
    return n;
}

void vein_js_free(uint64_t handle) {
    Vm *vm = (Vm *)(uintptr_t)handle;
    call_free(vm, vm->current);
    while (vm->head) {
        Call *next = vm->head->next;
        call_free(vm, vm->head);
        vm->head = next;
    }
    JS_FreeValue(vm->ctx, vm->promise);
    JS_FreeContext(vm->ctx);
    JS_FreeRuntime(vm->rt);
    free(vm->out.p);
    free(vm->payload.p);
    free(vm);
}
