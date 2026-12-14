export function isUniqueViolation(
    error: unknown,
    constraint?: string,
): boolean {
    const e = error as {
        sqlState?: string;
        constraint?: string;
        cause?: { code?: string; constraint?: string };
    };

    const isUnique = e?.sqlState === "23505" || e?.cause?.code === "23505";

    if (!isUnique) return false;
    if (!constraint) return true;

    return (e.constraint ?? e.cause?.constraint) === constraint;
}
