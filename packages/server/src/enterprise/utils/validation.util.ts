export function isInvalidUUID(id: unknown): boolean {
    const regexUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    return !id || typeof id !== 'string' || !regexUUID.test(id)
}

export function isInvalidEmail(email: unknown): boolean {
    const regexEmail = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/
    return !email || typeof email !== 'string' || email.length > 255 || !regexEmail.test(email)
}

export function isInvalidName(name: unknown): boolean {
    return !name || typeof name !== 'string' || name.length > 100
}

export function isInvalidDateTime(dateTime: unknown): boolean {
    const regexDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/
    return !dateTime || typeof dateTime !== 'string' || !regexDateTime.test(dateTime)
}

export function isInvalidPassword(password: unknown): boolean {
    // EASYAI-PATCH: 去掉「必须含大写字母」要求,让统一密码 `admin@123` 通过校验。
    // easy-ai / Langfuse / RAGFlow 都用 admin@easyai.com / admin@123 统一凭据
    // (见 memory: unified-admin-credentials),Flowise 原版规则会拒 admin@123(缺大写)。
    // 仅放宽大写要求,其他规则(长度/小写/数字/特殊字符)保留。
    if (!password || typeof password !== 'string' || password.length > 128) {
        return true
    }

    const regexPassword = /^(?=.*[a-z])(?=.*\d)(?=.*[^a-zA-Z0-9]).{8,}$/
    return !regexPassword.test(password)
}

/**
 * Validates the password and throws an Error with a descriptive message if invalid.
 * No-op when the password is valid.
 * @throws Error with message "Invalid password: Must contain ..." or "Invalid password: Password is required."
 */
export function validatePasswordOrThrow(password: unknown): void {
    if (!isInvalidPassword(password)) return

    if (typeof password !== 'string') {
        throw new Error('Invalid password: Password is required.')
    }

    const errors: string[] = []
    if (!/(?=.*[a-z])/.test(password)) errors.push('at least one lowercase letter')
    // EASYAI-PATCH: 去掉大写检查(见上面 isInvalidPassword)
    if (!/(?=.*\d)/.test(password)) errors.push('at least one number')
    if (!/(?=.*[^a-zA-Z0-9])/.test(password)) errors.push('at least one special character')
    if (password.length < 8) errors.push('minimum length of 8 characters')
    if (password.length > 128) errors.push('less than or equal to 128 characters')

    throw new Error(`Invalid password: Must contain ${errors.join(', ')}`)
}
