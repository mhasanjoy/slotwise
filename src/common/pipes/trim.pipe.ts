import { ArgumentMetadata, Injectable, PipeTransform } from "@nestjs/common";

@Injectable()
export class TrimPipe implements PipeTransform {
    transform(value: any, metadata: ArgumentMetadata) {
        return this.trimValue(value);
    }

    private trimValue(value: unknown, key?: string): unknown {
        // Never modify passwords
        if (key?.toLowerCase().includes("password")) {
            return value;
        }

        if (typeof value === "string") {
            return value.trim();
        }

        if (Array.isArray(value)) {
            return value.map((item) => this.trimValue(item));
        }

        if (value && typeof value === "object") {
            return Object.fromEntries(
                Object.entries(value).map(([key, val]) => [
                    key,
                    this.trimValue(val, key),
                ]),
            );
        }

        return value;
    }
}
