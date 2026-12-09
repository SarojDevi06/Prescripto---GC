import express from 'express'
import {
    listQueries,
    getQueryById,
    assignQuery,
    updateQueryStatus,
    escalateQuery,
    addInternalNote,
    replyToQuery,
    getQueryAnalytics
} from '../controllers/queryController.js'
import { authStaffOrAdmin } from '../middleware/authStaff.js'

const queryRouter = express.Router()

// All routes require valid Admin or Staff authentication
queryRouter.use(authStaffOrAdmin)

queryRouter.get('/analytics', getQueryAnalytics)
queryRouter.get('/', listQueries)
queryRouter.get('/:id', getQueryById)
queryRouter.put('/:id/assign', assignQuery)
queryRouter.put('/:id/status', updateQueryStatus)
queryRouter.put('/:id/escalate', escalateQuery)
queryRouter.post('/:id/notes', addInternalNote)
queryRouter.post('/:id/reply', replyToQuery)

export default queryRouter
