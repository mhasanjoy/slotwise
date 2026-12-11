import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly transporter: nodemailer.Transporter;

    constructor(private readonly configService: ConfigService) {
        const host = this.configService.getOrThrow<string>("mail.host");
        const port = this.configService.getOrThrow<number>("mail.port");
        const secure = this.configService.getOrThrow<boolean>("mail.secure");
        const user = this.configService.getOrThrow<string>("mail.user");
        const password = this.configService.getOrThrow<string>("mail.password");

        this.transporter = nodemailer.createTransport({
            host,
            port,
            secure,
            auth: {
                user,
                pass: password,
            },
        });
    }

    async sendEmail(options: {
        to: string;
        subject: string;
        html: string;
        text?: string;
    }) {
        const from = this.configService.getOrThrow<string>("mail.from");

        try {
            const result = await this.transporter.sendMail({
                from,
                to: options.to,
                subject: options.subject,
                html: options.html,
                text: options.text,
            });

            this.logger.log(`Email sent successfully: ${result.messageId}`);

            return result;
        } catch (error) {
            this.logger.error(
                `Failed to send email to ${options.to}`,
                error instanceof Error ? error.stack : undefined,
            );

            throw error;
        }
    }

    async sendVerificationEmail(email: string, token: string) {
        const appUrl = this.configService.getOrThrow<string>("app.url");
        const verificationLink = `${appUrl}/verify-email?token=${token}`;

        return this.sendEmail({
            to: email,
            subject: "Verify Your Email Address",

            html: `
                <!DOCTYPE html>
                <html>
                    <head>
                        <meta charset="UTF-8" />
                        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                        <title>Email Verification</title>
                    </head>

                    <body style="
                        font-family: Arial, sans-serif;
                        background-color: #f4f4f4;
                        padding: 30px;
                    ">
                        <div style="
                        max-width: 500px;
                        margin: auto;
                        background: #ffffff;
                        padding: 30px;
                        border-radius: 10px;
                        text-align: center;
                        ">
                            <h2>Verify Your Email</h2>

                            <p>
                                Thank you for creating an account.
                                Please verify your email address
                                by clicking the button below.
                            </p>

                            <a
                                href="${verificationLink}"
                                style="
                                display: inline-block;
                                padding: 12px 25px;
                                background-color: #2563eb;
                                color: #ffffff;
                                text-decoration: none;
                                border-radius: 6px;
                                "
                            >
                                Verify Email
                            </a>

                            <p style="margin-top: 25px; color: #666;">
                                This link expires in 15 minutes.
                            </p>

                            <p style="color: #999; font-size: 12px;">
                                If you didn't create this account,
                                you can safely ignore this email.
                            </p>
                        </div>
                    </body>
                </html>
            `,

            text: `
                Thank you for creating an account.

                Verify your email using this link: ${verificationLink}

                This link expires in 15 minutes.
            `,
        });
    }
}
