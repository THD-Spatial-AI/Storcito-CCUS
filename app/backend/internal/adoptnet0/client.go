package adoptnet0

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// estimate can take minutes without the precomputed table
const timeout = 5 * time.Minute

// Client talks to the AdOpT service.
type Client struct {
	baseURL string
	http    *http.Client
}

func NewClient(baseURL string) *Client {
	return &Client{
		baseURL: strings.TrimRight(baseURL, "/"),
		http:    &http.Client{Timeout: timeout},
	}
}

// Nodes is what the estimate accepts, sink ids without "sink:".
type Nodes struct {
	Snapshot   string   `json:"snapshot"`
	EmitterIDs []string `json:"emitter_ids"`
	SinkIDs    []string `json:"sink_ids"`
}

type CheckReport struct {
	Problems    []string `json:"problems"`
	Warnings    []string `json:"warnings"`
	Emitters    int      `json:"emitters"`
	Sinks       int      `json:"sinks"`
	Connections int      `json:"connections"`
	Nodes       int      `json:"nodes"`
}

type EstimateRequest struct {
	Case           map[string]any `json:"case"`
	RenewableShare float64        `json:"renewable_share"`
	ClimateYear    int            `json:"climate_year,omitempty"`
}

type HTTPError struct {
	StatusCode int
	Detail     json.RawMessage
}

func (e *HTTPError) Error() string {
	return fmt.Sprintf("adoptnet0 %d: %s", e.StatusCode, e.Detail)
}

func (c *Client) Nodes(ctx context.Context) (*Nodes, error) {
	var out Nodes
	if err := c.do(ctx, http.MethodGet, "/nodes", nil, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

func (c *Client) Check(ctx context.Context, caseSettings map[string]any) (*CheckReport, error) {
	var out CheckReport
	if err := c.do(ctx, http.MethodPost, "/check", map[string]any{"case": caseSettings}, &out); err != nil {
		return nil, err
	}
	return &out, nil
}

// Estimate passes the response on as it is.
func (c *Client) Estimate(ctx context.Context, req EstimateRequest) (json.RawMessage, error) {
	var out json.RawMessage
	if err := c.do(ctx, http.MethodPost, "/estimate", req, &out); err != nil {
		return nil, err
	}
	return out, nil
}

func (c *Client) do(ctx context.Context, method, path string, body, out any) error {
	var reader io.Reader
	if body != nil {
		data, err := json.Marshal(body)
		if err != nil {
			return err
		}
		reader = bytes.NewReader(data)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.baseURL+path, reader)
	if err != nil {
		return err
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("adoptnet0 unreachable: %w", err)
	}
	defer func() { _ = resp.Body.Close() }()

	if resp.StatusCode != http.StatusOK {
		// fastapi puts the reason in detail, can be a string or an object
		var payload struct {
			Detail json.RawMessage `json:"detail"`
		}
		data, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		if json.Unmarshal(data, &payload) != nil || len(payload.Detail) == 0 {
			payload.Detail, _ = json.Marshal(strings.TrimSpace(string(data)))
		}
		return &HTTPError{StatusCode: resp.StatusCode, Detail: payload.Detail}
	}
	return json.NewDecoder(resp.Body).Decode(out)
}
