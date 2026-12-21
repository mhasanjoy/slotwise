import {
    applyDecorators,
    BadRequestException,
    UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { memoryStorage } from "multer";
import {
    ALLOWED_IMAGE_MIME,
    MAX_IMAGE_BYTES,
} from "../constants/image-upload.constants.js";

export function ImageUpload(fieldName: string) {
    return applyDecorators(
        UseInterceptors(
            FileInterceptor(fieldName, {
                storage: memoryStorage(),
                limits: {
                    fileSize: MAX_IMAGE_BYTES,
                    files: 1,
                    fields: 5,
                },
                fileFilter: (_req, file, callback) => {
                    if (
                        !(ALLOWED_IMAGE_MIME as readonly string[]).includes(
                            file.mimetype,
                        )
                    ) {
                        return callback(
                            new BadRequestException(
                                "Only JPEG, PNG, and WebP images are allowed",
                            ),
                            false,
                        );
                    }
                    callback(null, true);
                },
            }),
        ),
    );
}
