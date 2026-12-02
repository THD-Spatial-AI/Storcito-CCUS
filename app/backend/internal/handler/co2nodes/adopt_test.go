package co2nodes

import (
	"slices"
	"testing"

	"platform.local/common/pkg/models"

	"spatialhub_backend/internal/adoptnet0"
)

func TestSupportedIDs(t *testing.T) {
	rows := []models.CO2Node{
		{ID: 1, NodeID: "sde:SDE1666580", NodeType: "biogas"},
		{ID: 2, NodeID: "mastr:SEE925599434282", NodeType: "coal_power"}, // not in snapshot
		{ID: 3, NodeID: "sink:0", NodeType: models.NodeTypeUtilisation},
		{ID: 4, NodeID: "sink:store:aramis", NodeType: models.NodeTypeStorage},
		{ID: 5, NodeID: "0", NodeType: models.NodeTypeUtilisation},   // no prefix, should not match
		{ID: 6, NodeID: "sink:store:aramis", NodeType: "coal_power"}, // sink id on an emitter
	}
	nodes := &adoptnet0.Nodes{EmitterIDs: []string{"sde:SDE1666580"}, SinkIDs: []string{"0", "store:aramis"}}

	got := supportedIDs(rows, nodes)
	if want := []uint{1, 3, 4}; !slices.Equal(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}
