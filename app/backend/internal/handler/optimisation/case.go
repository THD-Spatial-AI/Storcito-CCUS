package optimisation

import (
	"errors"
	"fmt"
	"slices"
	"strings"

	"platform.local/common/pkg/models"
)

// what each case type accepts on top of its sites, same names as the model
var allowedOptions = map[string][]string{
	"existing_projects": {"allow_new_connections"},
	"region":            {"rural_only", "min_emitter_t_per_yr", "storage_anywhere", "max_km"},
	"point_to_point":    {},
	"find_partners":     {"max_km", "partner_sink_kinds"},
}

var commonOptions = []string{"modes", "sinks"}

type Region struct {
	NutsLevel string   `json:"nuts_level"`
	NutsCodes []string `json:"nuts_codes"`
}

type CaseRequest struct {
	Application string         `json:"application"`
	NodeIDs     []uint         `json:"node_ids"`
	Region      *Region        `json:"region"`
	Options     map[string]any `json:"options"`
}

// so the estimate request, which embeds it, can be read the same way
func (r CaseRequest) base() CaseRequest { return r }

// snapshot ids of the picked nodes, sinks lose the "sink:" prefix
func snapshotIDs(nodes []models.CO2Node) (emitters, sinks []string, err error) {
	for _, node := range nodes {
		switch {
		case node.IsEmitter():
			emitters = append(emitters, node.NodeID)
		case node.IsSink():
			id, ok := strings.CutPrefix(node.NodeID, "sink:")
			if !ok {
				return nil, nil, fmt.Errorf("sink %q has no sink: prefix", node.NodeID)
			}
			sinks = append(sinks, id)
		default:
			return nil, nil, fmt.Errorf("node %q (%s) is not an emitter or a sink", node.NodeID, node.NodeType)
		}
	}
	return emitters, sinks, nil
}

// buildCase turns the request into a case dict like global_vars.CASES.
func buildCase(req CaseRequest, nodes []models.CO2Node) (map[string]any, error) {
	allowed, ok := allowedOptions[req.Application]
	if !ok {
		return nil, fmt.Errorf("unknown application %q", req.Application)
	}
	for key := range req.Options {
		if !slices.Contains(allowed, key) && !slices.Contains(commonOptions, key) {
			return nil, fmt.Errorf("%s does not take option %q", req.Application, key)
		}
	}
	emitters, sinks, err := snapshotIDs(nodes)
	if err != nil {
		return nil, err
	}

	out := map[string]any{"application": req.Application}
	switch req.Application {
	case "existing_projects":
		if len(emitters) == 0 || len(sinks) == 0 {
			return nil, errors.New("existing_projects needs at least one emitter and one sink")
		}
		out["emitter_ids"], out["sink_ids"] = emitters, sinks
	case "point_to_point":
		if len(emitters) != 1 || len(sinks) != 1 {
			return nil, errors.New("point_to_point needs exactly one emitter and one sink")
		}
		out["emitter_id"], out["sink_id"] = emitters[0], sinks[0]
	case "find_partners":
		if len(nodes) != 1 {
			return nil, errors.New("find_partners needs exactly one site")
		}
		out["site_id"] = append(emitters, sinks...)[0]
	case "region":
		if len(nodes) > 0 {
			return nil, errors.New("region takes no node_ids, only the region")
		}
		if req.Region == nil || !slices.Contains([]string{"nuts1", "nuts2", "nuts3"}, req.Region.NutsLevel) ||
			len(req.Region.NutsCodes) == 0 {
			return nil, errors.New("region needs nuts_level (nuts1, nuts2 or nuts3) and nuts_codes")
		}
		out["nuts_level"], out["nuts_codes"] = req.Region.NutsLevel, req.Region.NutsCodes
	}
	for key, value := range req.Options {
		out[key] = value
	}
	return out, nil
}
