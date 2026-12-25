import "dotenv/config";
import nodemailer from "nodemailer";

if (!process.env.SMTP_PASS) throw new Error("Set SMTP_PASS in .env first");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.SMTP_USER || "lockedin.eg.support@gmail.com",
    pass: process.env.SMTP_PASS,
  },
});

async function main() {
  try {
    const info = await transporter.sendMail({
      from: "LockedIn <lockedin.eg.support@gmail.com>",
      to: process.argv[2] || "lockedin.eg.support@gmail.com",
      subject: "Test Email from LockedIn",
      text: "This is a test email.",
    });
    console.log("Email sent successfully:", info);
  } catch (err) {
    console.error("Error sending email:", err);
  }
}

main();
