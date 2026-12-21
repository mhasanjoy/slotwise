import {
    Injectable,
    InternalServerErrorException,
    Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { UploadApiResponse } from "cloudinary";
import { v2 as cloudinary } from "cloudinary";

@Injectable()
export class CloudinaryService {
    private readonly logger = new Logger(CloudinaryService.name);

    constructor(configService: ConfigService) {
        cloudinary.config({
            cloud_name: configService.getOrThrow<string>(
                "cloudinary.cloudName",
            ),
            api_key: configService.getOrThrow<string>("cloudinary.apiKey"),
            api_secret: configService.getOrThrow<string>(
                "cloudinary.apiSecret",
            ),
        });
    }

    uploadImage(buffer: Buffer): Promise<UploadApiResponse> {
        return new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder: "slotwise/profile-images",
                    resource_type: "image",
                    allowed_formats: ["jpg", "png", "webp"],
                    // Cap dimensions so huge originals aren't stored
                    transformation: [
                        { width: 1024, height: 1024, crop: "limit" },
                    ],
                },
                (error, result) => {
                    if (error || !result) {
                        this.logger.error("Cloudinary upload failed", error);
                        return reject(
                            new InternalServerErrorException(
                                "Image upload failed",
                            ),
                        );
                    }
                    resolve(result);
                },
            );

            stream.end(buffer);
        });
    }

    async deleteImage(publicId: string): Promise<void> {
        try {
            await cloudinary.uploader.destroy(publicId, {
                resource_type: "image",
            });
        } catch (error) {
            // Best effort: an orphaned image shouldn't fail a request
            this.logger.error(`Failed to delete image ${publicId}`, error);
        }
    }
}
