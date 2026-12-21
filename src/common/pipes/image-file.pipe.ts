import { BadRequestException, PipeTransform } from "@nestjs/common";
import { fileTypeFromBuffer } from "file-type";
import { ALLOWED_IMAGE_MIME } from "../constants/image-upload.constants.js";

export class ImageFilePipe implements PipeTransform<
    Express.Multer.File | undefined,
    Promise<Express.Multer.File | undefined>
> {
    constructor(private readonly options: { required?: boolean } = {}) {}

    async transform(file: Express.Multer.File | undefined) {
        if (!file) {
            if (this.options.required ?? true) {
                throw new BadRequestException("Image file is required");
            }

            return undefined;
        }

        // Trust the bytes, not the Content-Type header
        const detected = await fileTypeFromBuffer(file.buffer);

        if (
            !detected ||
            !(ALLOWED_IMAGE_MIME as readonly string[]).includes(detected.mime)
        ) {
            throw new BadRequestException(
                "Only JPEG, PNG, and WebP images are allowed",
            );
        }

        file.mimetype = detected.mime;

        return file;
    }
}
