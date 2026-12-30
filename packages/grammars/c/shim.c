/* The only C that Vein adds: run one tree-sitter query over one source file and hand the captures
 * to Blood as plain numbers. */
#include <stdatomic.h>
#include <stddef.h>
#include <stdint.h>
#include <string.h>
#include <time.h>

#include "tree_sitter/api.h"

const TSLanguage *tree_sitter_typescript(void);
const TSLanguage *tree_sitter_tsx(void);
const TSLanguage *tree_sitter_rust(void);
const TSLanguage *tree_sitter_javascript(void);
const TSLanguage *tree_sitter_python(void);
const TSLanguage *tree_sitter_go(void);
const TSLanguage *tree_sitter_c(void);
const TSLanguage *tree_sitter_cpp(void);
const TSLanguage *tree_sitter_c_sharp(void);
const TSLanguage *tree_sitter_java(void);
const TSLanguage *tree_sitter_kotlin(void);
const TSLanguage *tree_sitter_swift(void);
const TSLanguage *tree_sitter_php(void);
const TSLanguage *tree_sitter_ruby(void);
const TSLanguage *tree_sitter_lua(void);
const TSLanguage *tree_sitter_bash(void);
const TSLanguage *tree_sitter_sql(void);
const TSLanguage *tree_sitter_html(void);
const TSLanguage *tree_sitter_css(void);
const TSLanguage *tree_sitter_json(void);
const TSLanguage *tree_sitter_yaml(void);
const TSLanguage *tree_sitter_toml(void);

#define LANGUAGES 22
#define FIELDS 6

static const TSLanguage *language_for(uint32_t lang) {
  switch (lang) {
    case 0: return tree_sitter_typescript();
    case 1: return tree_sitter_tsx();
    case 2: return tree_sitter_rust();
    case 3: return tree_sitter_javascript();
    case 4: return tree_sitter_python();
    case 5: return tree_sitter_go();
    case 6: return tree_sitter_c();
    case 7: return tree_sitter_cpp();
    case 8: return tree_sitter_c_sharp();
    case 9: return tree_sitter_java();
    case 10: return tree_sitter_kotlin();
    case 11: return tree_sitter_swift();
    case 12: return tree_sitter_php();
    case 13: return tree_sitter_ruby();
    case 14: return tree_sitter_lua();
    case 15: return tree_sitter_bash();
    case 16: return tree_sitter_sql();
    case 17: return tree_sitter_html();
    case 18: return tree_sitter_css();
    case 19: return tree_sitter_json();
    case 20: return tree_sitter_yaml();
    case 21: return tree_sitter_toml();
    default: return NULL;
  }
}

/* A compiled query is read-only, so every thread shares one per language. Each language is only
 * ever asked for with the same query text. */
static _Atomic(TSQuery *) queries[LANGUAGES];

static TSQuery *query_for(uint32_t lang, const uint8_t *text, size_t len) {
  if (lang >= LANGUAGES) return NULL;
  TSQuery *found = atomic_load(&queries[lang]);
  if (found) return found;
  uint32_t offset = 0;
  TSQueryError error = TSQueryErrorNone;
  TSQuery *built = ts_query_new(language_for(lang), (const char *)text, (uint32_t)len, &offset, &error);
  if (!built) return NULL;
  TSQuery *expected = NULL;
  if (atomic_compare_exchange_strong(&queries[lang], &expected, built)) return built;
  ts_query_delete(built);
  return expected;
}

/* The capture names, each followed by '\n'. Returns the bytes needed, or -1 for a bad query. */
int64_t vein_ts_names(uint32_t lang, const uint8_t *query, size_t query_len, uint8_t *out, size_t cap) {
  TSQuery *q = query_for(lang, query, query_len);
  if (!q) return -1;
  size_t need = 0;
  uint32_t count = ts_query_capture_count(q);
  for (uint32_t i = 0; i < count; i++) {
    uint32_t len = 0;
    const char *name = ts_query_capture_name_for_id(q, i, &len);
    if (need + len + 1 <= cap) {
      memcpy(out + need, name, len);
      out[need + len] = '\n';
    }
    need += len + 1;
  }
  return (int64_t)need;
}

/* A hostile file must not hold the indexer: parsing and querying share one deadline. */
typedef struct {
  struct timespec end;
  int expired;
} deadline;

static int past(deadline *d) {
  struct timespec now;
  timespec_get(&now, TIME_UTC);
  if (now.tv_sec > d->end.tv_sec || (now.tv_sec == d->end.tv_sec && now.tv_nsec > d->end.tv_nsec)) d->expired = 1;
  return d->expired;
}

static bool stop_parsing(TSParseState *state) { return past((deadline *)state->payload); }
static bool stop_querying(TSQueryCursorState *state) { return past((deadline *)state->payload); }

typedef struct {
  const uint8_t *src;
  size_t len;
} text;

static const char *read_text(void *payload, uint32_t byte, TSPoint point, uint32_t *read) {
  (void)point;
  text *t = (text *)payload;
  if (byte >= t->len) {
    *read = 0;
    return "";
  }
  *read = (uint32_t)(t->len - byte);
  return (const char *)t->src + byte;
}

/* Writes match, capture, start byte, end byte, start row and end row for every capture. Returns the
 * number of values needed, which can be more than `cap`; -1 when parsing or the query failed; -2
 * when the file took longer than `budget_ms`. */
int64_t vein_ts_captures(uint32_t lang, const uint8_t *src, size_t src_len, const uint8_t *query,
                         size_t query_len, uint64_t budget_ms, uint32_t *out, size_t cap) {
  TSQuery *q = query_for(lang, query, query_len);
  if (!q) return -1;
  deadline d = {0};
  timespec_get(&d.end, TIME_UTC);
  d.end.tv_sec += (time_t)(budget_ms / 1000);
  d.end.tv_nsec += (long)(budget_ms % 1000) * 1000000L;
  if (d.end.tv_nsec >= 1000000000L) {
    d.end.tv_sec += 1;
    d.end.tv_nsec -= 1000000000L;
  }
  TSParser *parser = ts_parser_new();
  ts_parser_set_language(parser, language_for(lang));
  text source = {src, src_len};
  TSInput input = {&source, read_text, TSInputEncodingUTF8, NULL};
  TSParseOptions options = {&d, stop_parsing};
  TSTree *tree = ts_parser_parse_with_options(parser, NULL, input, options);
  ts_parser_delete(parser);
  if (!tree) return d.expired ? -2 : -1;
  TSQueryCursor *cursor = ts_query_cursor_new();
  TSQueryCursorOptions query_options = {&d, stop_querying};
  ts_query_cursor_exec_with_options(cursor, q, ts_tree_root_node(tree), &query_options);
  size_t need = 0;
  uint32_t match_number = 0;
  TSQueryMatch match;
  while (ts_query_cursor_next_match(cursor, &match)) {
    for (uint16_t i = 0; i < match.capture_count; i++) {
      TSNode node = match.captures[i].node;
      if (need + FIELDS <= cap) {
        out[need] = match_number;
        out[need + 1] = match.captures[i].index;
        out[need + 2] = ts_node_start_byte(node);
        out[need + 3] = ts_node_end_byte(node);
        out[need + 4] = ts_node_start_point(node).row;
        out[need + 5] = ts_node_end_point(node).row;
      }
      need += FIELDS;
    }
    match_number++;
    /* A run of matches that never yields to the callback still has to stop. */
    if ((match_number & 1023) == 0 && past(&d)) break;
  }
  ts_query_cursor_delete(cursor);
  ts_tree_delete(tree);
  return d.expired ? -2 : (int64_t)need;
}
