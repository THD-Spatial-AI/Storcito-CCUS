package routes

import (
	"github.com/gin-gonic/gin"

	optimisationhandler "spatialhub_backend/internal/handler/optimisation"
)

func registerOptimisationRoutes(api *gin.RouterGroup, handler *optimisationhandler.Handler) {
	if handler == nil {
		return
	}
	api.POST("/optimisation/check", handler.Check)
	api.POST("/optimisation/estimate", handler.Estimate)
}
