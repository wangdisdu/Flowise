// EASYAI-PATCH: Trusted-header SSO bridge for embedding Flowise inside easy-ai.
// Activated only when EASYAI_TRUSTED_HEADER === 'true'. With the env var unset
// or absent headers, this middleware is a no-op so Flowise behaves like upstream.
//
// Contract (set by the easy-ai backend reverse proxy, never by the browser):
//   X-EasyAI-User       — easy-ai user id (string, e.g. snowflake)
//   X-EasyAI-Workspace  — optional workspace id (M1 ignores it; reserved for M2)
//   X-EasyAI-Ts         — unix-ms timestamp; rejected if skew > 60s
//   X-EasyAI-Sign       — hex(hmac-sha256(EASYAI_SHARED_SECRET, "{user}.{workspace}.{ts}"))
//
// On success the middleware constructs req.user with the single default
// Organization+Workspace that Flowise creates on first registration (OPEN_SOURCE
// platform is single-tenant), and marks the request with `_easyaiTrusted = true`
// so the downstream auth gate can short-circuit.

import { createHmac, timingSafeEqual } from 'crypto'
import { NextFunction, Request, Response } from 'express'
import { DataSource } from 'typeorm'
import { Organization } from '../../database/entities/organization.entity'
import { Workspace } from '../../database/entities/workspace.entity'
import logger from '../../../utils/logger'

const HEADER_USER = 'x-easyai-user'
const HEADER_WORKSPACE = 'x-easyai-workspace'
const HEADER_TS = 'x-easyai-ts'
const HEADER_SIGN = 'x-easyai-sign'
const MAX_SKEW_MS = 60_000

type CachedDefault = { workspace: Workspace; organization: Organization }
let cachedDefault: CachedDefault | null = null

async function loadDefaultWorkspace(dataSource: DataSource): Promise<CachedDefault | null> {
    if (cachedDefault) return cachedDefault
    const workspace = await dataSource.getRepository(Workspace).findOne({
        where: {},
        order: { createdDate: 'ASC' }
    })
    if (!workspace || !workspace.organizationId) return null
    const organization = await dataSource.getRepository(Organization).findOne({
        where: { id: workspace.organizationId }
    })
    if (!organization) return null
    cachedDefault = { workspace, organization }
    return cachedDefault
}

function verifySignature(user: string, workspace: string, ts: string, sign: string, secret: string): boolean {
    const tsNum = Number(ts)
    if (!Number.isFinite(tsNum)) return false
    if (Math.abs(Date.now() - tsNum) > MAX_SKEW_MS) return false
    const expected = createHmac('sha256', secret).update(`${user}.${workspace}.${ts}`).digest('hex')
    if (expected.length !== sign.length) return false
    try {
        return timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(sign, 'hex'))
    } catch {
        return false
    }
}

export function easyaiTrustedHeaderAuth(getDataSource: () => DataSource) {
    return async function easyaiTrustedHeaderMiddleware(req: Request, res: Response, next: NextFunction) {
        if (process.env.EASYAI_TRUSTED_HEADER !== 'true') return next()

        const userId = req.header(HEADER_USER)
        const ts = req.header(HEADER_TS)
        const sign = req.header(HEADER_SIGN)
        if (!userId || !ts || !sign) return next()

        const secret = process.env.EASYAI_SHARED_SECRET
        if (!secret) {
            logger.warn('[easyai] EASYAI_TRUSTED_HEADER enabled but EASYAI_SHARED_SECRET is empty; ignoring trusted headers')
            return next()
        }

        const workspaceHeader = req.header(HEADER_WORKSPACE) || ''
        if (!verifySignature(userId, workspaceHeader, ts, sign, secret)) {
            return res.status(401).json({ error: 'easyai trusted-header signature mismatch' })
        }

        const defaults = await loadDefaultWorkspace(getDataSource())
        if (!defaults) {
            return res.status(503).json({
                error: 'easyai bridge: no default Flowise workspace found. Register an account in Flowise UI once to bootstrap.'
            })
        }

        // @ts-ignore - matches LoggedInUser shape from Interface.Enterprise.ts
        req.user = {
            id: userId,
            email: `${userId}@easyai.local`,
            name: userId,
            roleId: '',
            activeOrganizationId: defaults.organization.id,
            activeOrganizationSubscriptionId: '',
            activeOrganizationCustomerId: '',
            activeOrganizationProductId: '',
            isOrganizationAdmin: true,
            activeWorkspaceId: defaults.workspace.id,
            activeWorkspace: defaults.workspace.name,
            assignedWorkspaces: [
                {
                    id: defaults.workspace.id,
                    name: defaults.workspace.name,
                    role: 'owner',
                    organizationId: defaults.organization.id
                }
            ],
            permissions: [],
            features: {}
        }
        ;(req as any)._easyaiTrusted = true
        return next()
    }
}
