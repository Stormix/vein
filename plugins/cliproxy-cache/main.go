// Command cliproxy-cache is a CLIProxyAPI plugin that names what broke the prompt cache.
// It only observes: it returns no request changes, and keeps hashes and short labels, never prompt text.
package main

import "C"

import (
	"encoding/json"
	"net/http"
	"strings"
	"time"
	"unsafe"

	"github.com/router-for-me/CLIProxyAPI/v8/sdk/pluginabi"
	wire "github.com/router-for-me/CLIProxyAPI/v8/sdk/pluginabi/v2"
	"github.com/router-for-me/CLIProxyAPI/v8/sdk/pluginabi/v2/native"
	"github.com/router-for-me/CLIProxyAPI/v8/sdk/pluginapi"
)

const (
	version = "0.1.1"
	// schemaVersion is the first one where interceptors can decline the request body.
	schemaVersion = pluginabi.SchemaVersionRequestInterceptorOmitBody
	findingsPath  = "/plugins/cliproxy-cache/findings"
)

// watcher outlives reconfiguration: the host keeps the library loaded when its config changes.
var watcher = newEngine()

func main() {}

//export cliproxy_plugin_init_v2
func cliproxy_plugin_init_v2(host, plugin unsafe.Pointer) C.int {
	return C.int(native.Init(host, plugin, handle, nil))
}

func handle(call *wire.Call) (result *wire.Result, err error) {
	defer func() {
		if recover() != nil {
			watcher.errors.Add(1)
			result, err = &wire.Result{}, nil
		}
	}()
	switch call.Method() {
	case pluginabi.MethodPluginRegister, pluginabi.MethodPluginReconfigure:
		return &wire.Result{Data: map[string]any{
			"schema_version": schemaVersion,
			"metadata": pluginapi.Metadata{
				Name: "cliproxy-cache", Version: version, Author: "Stormix",
				GitHubRepository: "https://github.com/stormixlabs/vein",
			},
			"capabilities": map[string]any{
				"request_interceptor":                 true,
				"request_interceptor_omit_body_after": true,
				"usage_plugin":                        true,
				"management_api":                      true,
			},
		}}, nil
	case pluginabi.MethodRequestInterceptBefore:
		observe(call)
	case pluginabi.MethodUsageHandle:
		var record pluginapi.UsageRecord
		if call.Decode(&record) != nil {
			watcher.errors.Add(1)
			break
		}
		watcher.enqueue(0, func() { watcher.settle(record) })
	case pluginabi.MethodManagementRegister:
		return &wire.Result{Data: map[string]any{"routes": []any{
			map[string]any{"Method": http.MethodGet, "Path": findingsPath},
		}}}, nil
	case pluginabi.MethodManagementHandle:
		body, errMarshal := json.Marshal(watcher.report())
		if errMarshal != nil {
			return nil, errMarshal
		}
		return &wire.Result{Data: pluginapi.ManagementResponse{
			StatusCode: http.StatusOK,
			Headers:    http.Header{"Content-Type": {"application/json"}},
			Body:       body,
		}}, nil
	}
	return &wire.Result{}, nil
}

// observe copies the request and returns; hashing happens on the engine's own goroutine.
func observe(call *wire.Call) {
	at := time.Now()
	// Borrowed bytes are only valid until this call returns.
	var request struct {
		TraceID      string
		SourceFormat string
		CallerScope  string
		Metadata     map[string]any
		Body         []byte
	}
	if call.Borrow(&request) != nil {
		watcher.errors.Add(1)
		return
	}
	path, _ := request.Metadata["request_path"].(string)
	if request.TraceID == "" || (request.SourceFormat != protocolClaude && request.SourceFormat != protocolResponses) ||
		strings.HasSuffix(path, "/compact") || strings.HasSuffix(path, "/count_tokens") {
		return
	}
	size := len(request.Body)
	if !watcher.reserve(size) {
		return
	}
	body := append([]byte(nil), request.Body...)
	trace, protocol, caller := strings.Clone(request.TraceID), strings.Clone(request.SourceFormat), strings.Clone(request.CallerScope)
	watcher.enqueue(size, func() { watcher.observe(at, trace, protocol, caller, body) })
}
