import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import bcrypt from "bcrypt";

@Injectable()
export class PasswordService {
    private readonly saltRounds: number;

    constructor(config: ConfigService) {
        this.saltRounds = config.getOrThrow("bcrypt.saltRounds");
    }

    async hash(plain: string) {
        return await bcrypt.hash(plain, this.saltRounds);
    }

    async verify(plain: string, hash: string) {
        return await bcrypt.compare(plain, hash);
    }
}
