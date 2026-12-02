package adoptnet0

import (
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
)

// fake service, answers like the fastapi one
func fakeService(t *testing.T) *httptest.Server {
	t.Helper()
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch r.URL.Path {
		case "/nodes":
			_, _ = w.Write([]byte(`{"snapshot":"20261110-1352","emitter_ids":["sde:SDE1666580"],"sink_ids":["0","store:aramis"]}`))
		case "/check":
			var body map[string]any
			_ = json.NewDecoder(r.Body).Decode(&body)
			if _, ok := body["case"]; !ok {
				t.Errorf("check body has no case: %v", body)
			}
			_, _ = w.Write([]byte(`{"problems":[],"warnings":[],"emitters":1,"sinks":1,"connections":3,"nodes":2}`))
		case "/estimate":
			w.WriteHeader(http.StatusUnprocessableEntity)
			_, _ = w.Write([]byte(`{"detail":"renewable_share must be one of [0.5, 0.8, 1.0]"}`))
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(server.Close)
	return server
}

func TestNodes(t *testing.T) {
	nodes, err := NewClient(fakeService(t).URL).Nodes(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if nodes.Snapshot != "20261110-1352" || len(nodes.EmitterIDs) != 1 || nodes.SinkIDs[0] != "0" {
		t.Fatalf("unexpected nodes: %+v", nodes)
	}
}

func TestCheck(t *testing.T) {
	report, err := NewClient(fakeService(t).URL).Check(context.Background(), map[string]any{"application": "point_to_point"})
	if err != nil {
		t.Fatal(err)
	}
	if report.Connections != 3 || len(report.Problems) != 0 {
		t.Fatalf("unexpected report: %+v", report)
	}
}

func TestEstimateError(t *testing.T) {
	_, err := NewClient(fakeService(t).URL).Estimate(context.Background(), EstimateRequest{RenewableShare: 0.7})
	var httpErr *HTTPError
	if !errors.As(err, &httpErr) || httpErr.StatusCode != http.StatusUnprocessableEntity {
		t.Fatalf("want 422, got %v", err)
	}
	if string(httpErr.Detail) != `"renewable_share must be one of [0.5, 0.8, 1.0]"` {
		t.Fatalf("detail: %s", httpErr.Detail)
	}
}
