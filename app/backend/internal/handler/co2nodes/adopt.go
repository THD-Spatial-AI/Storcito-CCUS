package co2nodes

import (
	"sync"
	"time"

	"github.com/gin-gonic/gin"

	"platform.local/common/pkg/httputil"
	"platform.local/common/pkg/models"

	"spatialhub_backend/internal/adoptnet0"
)

// snapshot only changes on a rebuild, no need to ask every time
const adoptCacheTTL = 10 * time.Minute

type adoptCache struct {
	mu       sync.Mutex
	snapshot string
	ids      []uint
	loaded   time.Time
}

// AdoptSupported lists the nodes the AdOpT estimate can use.
func (h *Handler) AdoptSupported(c *gin.Context) {
	if h.adopt == nil {
		httputil.InternalError(c, "AdOpT client is not configured")
		return
	}
	h.adoptCache.mu.Lock()
	defer h.adoptCache.mu.Unlock()

	if time.Since(h.adoptCache.loaded) > adoptCacheTTL {
		nodes, err := h.adopt.Nodes(c.Request.Context())
		if err != nil {
			httputil.BadGateway(c, "AdOpT request failed: "+err.Error())
			return
		}
		var rows []models.CO2Node
		if err := h.db.Model(&models.CO2Node{}).Select("id, node_id, node_type").
			Where("source = ?", sourceStoreCO2).Find(&rows).Error; err != nil {
			httputil.InternalError(c, "Failed to load CO2 nodes")
			return
		}
		h.adoptCache.snapshot = nodes.Snapshot
		h.adoptCache.ids = supportedIDs(rows, nodes)
		h.adoptCache.loaded = time.Now()
	}
	httputil.SuccessResponse(c, gin.H{"snapshot": h.adoptCache.snapshot, "node_ids": h.adoptCache.ids})
}

// platform sinks are "sink:" + the snapshot id, emitters are the same
func supportedIDs(rows []models.CO2Node, nodes *adoptnet0.Nodes) []uint {
	emitters := make(map[string]bool, len(nodes.EmitterIDs))
	for _, id := range nodes.EmitterIDs {
		emitters[id] = true
	}
	sinks := make(map[string]bool, len(nodes.SinkIDs))
	for _, id := range nodes.SinkIDs {
		sinks["sink:"+id] = true
	}
	ids := []uint{}
	for _, row := range rows {
		if (row.IsEmitter() && emitters[row.NodeID]) || (row.IsSink() && sinks[row.NodeID]) {
			ids = append(ids, row.ID)
		}
	}
	return ids
}
