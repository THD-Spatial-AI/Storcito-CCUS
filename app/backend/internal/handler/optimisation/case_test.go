package optimisation

import (
	"reflect"
	"strings"
	"testing"

	"platform.local/common/pkg/models"
)

var (
	biogas   = models.CO2Node{ID: 1, NodeID: "sde:SDE1666580", NodeType: "biogas"}
	waste    = models.CO2Node{ID: 2, NodeID: "eprtr:NL.RIVM/000085002", NodeType: models.NodeTypeWasteToEnergy}
	methanol = models.CO2Node{ID: 3, NodeID: "sink:ccu_chemicals:nl:biomcn", NodeType: models.NodeTypeUtilisation}
	aramis   = models.CO2Node{ID: 4, NodeID: "sink:store:aramis", NodeType: models.NodeTypeStorage}
)

func TestBuildCase(t *testing.T) {
	modes := []any{"pipeline", "road"}
	tests := []struct {
		name  string
		req   CaseRequest
		nodes []models.CO2Node
		want  map[string]any
	}{
		{
			name:  "existing projects",
			req:   CaseRequest{Application: "existing_projects", Options: map[string]any{"modes": modes}},
			nodes: []models.CO2Node{biogas, waste, aramis},
			want: map[string]any{"application": "existing_projects", "modes": modes,
				"emitter_ids": []string{"sde:SDE1666580", "eprtr:NL.RIVM/000085002"}, "sink_ids": []string{"store:aramis"}},
		},
		{
			name:  "point to point",
			req:   CaseRequest{Application: "point_to_point"},
			nodes: []models.CO2Node{methanol, biogas},
			want: map[string]any{"application": "point_to_point",
				"emitter_id": "sde:SDE1666580", "sink_id": "ccu_chemicals:nl:biomcn"},
		},
		{
			name:  "find partners from a sink",
			req:   CaseRequest{Application: "find_partners", Options: map[string]any{"max_km": 50.0}},
			nodes: []models.CO2Node{methanol},
			want:  map[string]any{"application": "find_partners", "site_id": "ccu_chemicals:nl:biomcn", "max_km": 50.0},
		},
		{
			name: "region",
			req: CaseRequest{Application: "region", Region: &Region{NutsLevel: "nuts2", NutsCodes: []string{"NL13"}},
				Options: map[string]any{"rural_only": true}},
			want: map[string]any{"application": "region", "nuts_level": "nuts2", "nuts_codes": []string{"NL13"},
				"rural_only": true},
		},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			got, err := buildCase(tt.req, tt.nodes)
			if err != nil {
				t.Fatal(err)
			}
			if !reflect.DeepEqual(got, tt.want) {
				t.Fatalf("got %v\nwant %v", got, tt.want)
			}
		})
	}
}

func TestBuildCaseErrors(t *testing.T) {
	tests := []struct {
		name    string
		req     CaseRequest
		nodes   []models.CO2Node
		wantErr string
	}{
		{"unknown application", CaseRequest{Application: "everything"}, nil, "unknown application"},
		{"option of another case", CaseRequest{Application: "point_to_point", Options: map[string]any{"max_km": 10}},
			[]models.CO2Node{biogas, aramis}, "does not take option"},
		{"two emitters point to point", CaseRequest{Application: "point_to_point"},
			[]models.CO2Node{biogas, waste}, "exactly one emitter and one sink"},
		{"no sink in existing projects", CaseRequest{Application: "existing_projects"},
			[]models.CO2Node{biogas}, "at least one emitter and one sink"},
		{"two sites find partners", CaseRequest{Application: "find_partners"},
			[]models.CO2Node{biogas, aramis}, "exactly one site"},
		{"region without codes", CaseRequest{Application: "region", Region: &Region{NutsLevel: "nuts2"}},
			nil, "nuts_codes"},
		{"region with nodes", CaseRequest{Application: "region"}, []models.CO2Node{biogas}, "no node_ids"},
		{"sink without prefix", CaseRequest{Application: "find_partners"},
			[]models.CO2Node{{NodeID: "0", NodeType: models.NodeTypeUtilisation}}, "no sink: prefix"},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			_, err := buildCase(tt.req, tt.nodes)
			if err == nil || !strings.Contains(err.Error(), tt.wantErr) {
				t.Fatalf("want error with %q, got %v", tt.wantErr, err)
			}
		})
	}
}
