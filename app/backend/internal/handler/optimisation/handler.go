package optimisation

import (
	"errors"
	"net/http"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"platform.local/common/pkg/httputil"
	"platform.local/common/pkg/models"

	"spatialhub_backend/internal/adoptnet0"
)

// Handler runs the AdOpT check and estimate.
type Handler struct {
	db    *gorm.DB
	adopt *adoptnet0.Client
}

func NewHandler(db *gorm.DB, adopt *adoptnet0.Client) *Handler {
	return &Handler{db: db, adopt: adopt}
}

type estimateRequest struct {
	CaseRequest
	RenewableShare float64 `json:"renewable_share"`
	ClimateYear    int     `json:"climate_year"`
}

func (h *Handler) Check(c *gin.Context) {
	var req CaseRequest
	settings, ok := h.readCase(c, &req)
	if !ok {
		return
	}
	report, err := h.adopt.Check(c.Request.Context(), settings)
	if err != nil {
		respondUpstream(c, err)
		return
	}
	httputil.SuccessResponse(c, gin.H{"case": settings, "report": report})
}

func (h *Handler) Estimate(c *gin.Context) {
	var req estimateRequest
	settings, ok := h.readCase(c, &req)
	if !ok {
		return
	}
	result, err := h.adopt.Estimate(c.Request.Context(), adoptnet0.EstimateRequest{
		Case: settings, RenewableShare: req.RenewableShare, ClimateYear: req.ClimateYear,
	})
	if err != nil {
		respondUpstream(c, err)
		return
	}
	httputil.SuccessResponse(c, gin.H{"case": settings, "estimate": result})
}

// experts only for now, then the body, then the nodes from the db
func (h *Handler) readCase(c *gin.Context, req interface{ base() CaseRequest }) (map[string]any, bool) {
	userCtx, ok := httputil.GetUserContext(c)
	if !ok || !httputil.RequireExpertAccessFromContext(userCtx, c) {
		return nil, false
	}
	if h.adopt == nil {
		httputil.InternalError(c, "AdOpT client is not configured")
		return nil, false
	}
	if err := c.ShouldBindJSON(req); err != nil {
		httputil.BadRequest(c, "Invalid request body")
		return nil, false
	}
	caseReq := req.base()

	var nodes []models.CO2Node
	if len(caseReq.NodeIDs) > 0 {
		if err := h.db.Where("id IN ?", caseReq.NodeIDs).Find(&nodes).Error; err != nil {
			httputil.InternalError(c, "Failed to load CO2 nodes")
			return nil, false
		}
		if len(nodes) != len(caseReq.NodeIDs) {
			httputil.BadRequest(c, "Some nodes do not exist")
			return nil, false
		}
	}
	settings, err := buildCase(caseReq, nodes)
	if err != nil {
		httputil.BadRequest(c, err.Error())
		return nil, false
	}
	return settings, true
}

// 422 from the service has the check report or the reason, pass it on
func respondUpstream(c *gin.Context, err error) {
	var upstream *adoptnet0.HTTPError
	if errors.As(err, &upstream) && upstream.StatusCode == http.StatusUnprocessableEntity {
		c.JSON(upstream.StatusCode, gin.H{"error": upstream.Detail})
		return
	}
	httputil.BadGateway(c, "AdOpT request failed: "+err.Error())
}
