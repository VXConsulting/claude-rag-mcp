/**
 * Base error class for Dev Infrastructure
 */
export class DevFactoryError extends Error {
    code;
    constructor(message, code) {
        super(message);
        this.code = code;
        this.name = 'DevFactoryError';
    }
}
//# sourceMappingURL=base.js.map