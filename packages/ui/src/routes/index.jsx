import { useRoutes } from 'react-router-dom'

// routes
import MainRoutes from './MainRoutes'
import CanvasRoutes from './CanvasRoutes'
import ChatbotRoutes from './ChatbotRoutes'
import AuthRoutes from '@/routes/AuthRoutes'
import ExecutionRoutes from './ExecutionRoutes'

// ==============================|| ROUTING RENDER ||============================== //

// EASYAI-PATCH: basename is set on <BrowserRouter> in src/index.jsx, not here.
// The 2nd arg to useRoutes is locationArg, not basename — passing config.basename
// here silently broke route matching when running embedded under /flowise.
export default function ThemeRoutes() {
    return useRoutes([MainRoutes, AuthRoutes, CanvasRoutes, ChatbotRoutes, ExecutionRoutes])
}
