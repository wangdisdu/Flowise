// EASYAI-PATCH: Auto-bootstrap a default Organization+Workspace+admin user on
// first startup when Flowise is embedded inside easy-ai. This removes the
// manual "register an account once in the UI" step previously required by the
// trusted-header bridge (see middleware/easyai/trustedHeaderAuth.ts).
//
// Runs only when EASYAI_TRUSTED_HEADER === 'true'. If any Organization record
// already exists the bootstrap is a no-op, so it's safe to execute on every
// startup. The created admin user is never surfaced to end-users — trusted
// headers construct req.user from the easy-ai user id directly; this record
// exists only so the single Organization+Workspace pair the middleware needs
// is present.
//
// Defaults can be overridden via env:
//   EASYAI_BOOTSTRAP_EMAIL    (default: admin@easyai.local)
//   EASYAI_BOOTSTRAP_NAME     (default: easyai-admin)
//   EASYAI_BOOTSTRAP_PASSWORD (default: Easyai@12345 — passes strong-password rules)

import { DataSource } from 'typeorm'
import { Organization } from '../database/entities/organization.entity'
import logger from '../../utils/logger'
import { AccountService } from '../services/account.service'

export async function easyaiBootstrapDefaults(dataSource: DataSource): Promise<void> {
    if (process.env.EASYAI_TRUSTED_HEADER !== 'true') return

    const orgCount = await dataSource.getRepository(Organization).count()
    if (orgCount > 0) {
        logger.info('[easyai] bootstrap: organization already exists, skipping')
        return
    }

    const email = process.env.EASYAI_BOOTSTRAP_EMAIL || 'admin@easyai.local'
    const name = process.env.EASYAI_BOOTSTRAP_NAME || 'easyai-admin'
    const password = process.env.EASYAI_BOOTSTRAP_PASSWORD || 'Easyai@12345'

    try {
        const accountService = new AccountService()
        await accountService.register({
            user: { email, name, credential: password },
            organization: {},
            organizationUser: {},
            workspace: {},
            workspaceUser: {},
            role: {}
        })
        logger.info(`[easyai] bootstrap: created default Organization+Workspace+admin (${email})`)
    } catch (err) {
        logger.error('[easyai] bootstrap: failed to create default account', err)
        throw err
    }
}
