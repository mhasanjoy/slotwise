import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as nodemailer from "nodemailer";

@Injectable()
export class MailService {
    private readonly logger = new Logger(MailService.name);
    private readonly transporter: nodemailer.Transporter;
    private readonly appUrl: string;
    private readonly from: string;

    constructor(configService: ConfigService) {
        this.appUrl = configService.getOrThrow<string>("app.url");
        this.from = configService.getOrThrow<string>("mail.from");

        const host = configService.getOrThrow<string>("mail.host");
        const port = configService.getOrThrow<number>("mail.port");
        const secure = configService.getOrThrow<boolean>("mail.secure");
        const user = configService.getOrThrow<string>("mail.user");
        const password = configService.getOrThrow<string>("mail.password");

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
        try {
            const result = await this.transporter.sendMail({
                from: this.from,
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

    async sendVerificationEmail(to: string, token: string) {
        const verificationLink = `${this.appUrl}/verify-email?token=${token}`;

        return await this.sendEmail({
            to,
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

    async sendPasswordResetEmail(to: string, token: string) {
        const link = `${this.appUrl}/reset-password?token=${token}`;

        return await this.sendEmail({
            to,
            subject: "Reset Your Password",

            html: `
                <!DOCTYPE html>
                <html>
                    <head>
                        <meta charset="UTF-8" />
                        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                        <title>Reset Your Password</title>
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
                            <h2>Reset Your Password</h2>

                            <p>
                                We received a request to reset your password.
                                Click the button below to choose a new password.
                            </p>

                            <a
                                href="${link}"
                                style="
                                    display: inline-block;
                                    padding: 12px 25px;
                                    background-color: #2563eb;
                                    color: #ffffff;
                                    text-decoration: none;
                                    border-radius: 6px;
                                "
                            >
                                Reset Password
                            </a>

                            <p style="margin-top: 25px; color: #666;">
                                This link expires in 15 minutes.
                            </p>

                            <p style="color: #999; font-size: 12px;">
                                If you didn't request a password reset,
                                you can safely ignore this email.
                                Your password will remain unchanged.
                            </p>
                        </div>
                    </body>
                </html>
            `,

            text: `
                Reset Your Password

                We received a request to reset your password.

                Click the link below to choose a new password:
                ${link}

                This link expires in 15 minutes.

                If you didn't request a password reset, you can safely ignore this email.
                Your password will remain unchanged.
            `,
        });
    }

    async sendPasswordChangedEmail(to: string) {
        return await this.sendEmail({
            to,
            subject: "Your Password Has Been Changed",

            html: `
                <!DOCTYPE html>
                <html>
                    <head>
                        <meta charset="UTF-8" />
                        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                        <title>Password Changed Successfully</title>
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
                            <h2>Password Changed Successfully</h2>

                            <p>
                                Your account password has been changed successfully.
                            </p>

                            <p>
                                You can now use your new password to sign in
                                to your account.
                            </p>

                            <p style="
                                margin-top: 25px;
                                color: #666;
                                font-size: 14px;
                            ">
                                If you didn't make this change, your account
                                may be compromised. Please reset your password
                                immediately and contact our support team.
                            </p>

                            <p style="color: #999; font-size: 12px;">
                                This is an automated security notification.
                                Please do not reply to this email.
                            </p>
                        </div>
                    </body>
                </html>
            `,

            text: `
                Password Changed Successfully

                Your account password has been changed successfully.

                You can now use your new password to sign in to your account.

                If you didn't make this change, your account may be compromised.
                Please reset your password immediately and contact our support team.

                This is an automated security notification.
                Please do not reply to this email.
            `,
        });
    }
}
