import nodemailer from 'nodemailer';
import fs from 'fs/promises';
import Report from '../models/Report';

const getErrorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const getPopulatedUserName = (value: unknown): string => {
  if (!value || typeof value !== 'object') {
    return 'Unknown';
  }
  const maybeName = (value as { name?: unknown }).name;
  return typeof maybeName === 'string' && maybeName.trim()
    ? maybeName
    : 'Unknown';
};

// Email configuration
const emailConfig = {
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASSWORD || '',
  },
};

// Create transporter
const createTransporter = () => {
  return nodemailer.createTransport(emailConfig);
};

export interface EmailOptions {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
  attachments?: Array<{
    filename: string;
    path: string;
  }>;
}

export const sendEmail = async (options: EmailOptions): Promise<void> => {
  const transporter = createTransporter();

  const mailOptions = {
    from: process.env.SMTP_FROM || emailConfig.auth.user,
    to: Array.isArray(options.to) ? options.to.join(', ') : options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
    attachments: options.attachments,
  };

  try {
    await transporter.sendMail(mailOptions);
  } catch (error) {
    throw new Error(`Failed to send email: ${getErrorMessage(error)}`);
  }
};

export const sendReportEmail = async (
  reportId: string,
  recipients: string[],
  includePDF: boolean = true
): Promise<void> => {
  const report = await Report.findById(reportId).populate(
    'createdBy',
    'name email'
  );
  if (!report) {
    throw new Error('Report not found');
  }

  const createdBy = getPopulatedUserName(report.createdBy as unknown);
  const periodInfo =
    report.periodStart && report.periodEnd
      ? `${new Date(report.periodStart).toLocaleDateString()} - ${new Date(report.periodEnd).toLocaleDateString()}`
      : 'N/A';

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          padding: 20px;
        }
        .header {
          background-color: #0066cc;
          color: white;
          padding: 20px;
          border-radius: 5px 5px 0 0;
        }
        .content {
          background-color: #f9f9f9;
          padding: 20px;
          border: 1px solid #ddd;
        }
        .footer {
          background-color: #f5f5f5;
          padding: 15px;
          text-align: center;
          font-size: 12px;
          color: #666;
          border-radius: 0 0 5px 5px;
        }
        .info-row {
          margin: 10px 0;
        }
        .info-label {
          font-weight: bold;
          display: inline-block;
          width: 120px;
        }
        .status-badge {
          display: inline-block;
          padding: 5px 15px;
          border-radius: 20px;
          font-weight: bold;
          font-size: 12px;
        }
        .status-approved { background-color: #d1e7dd; color: #0f5132; }
        .status-submitted { background-color: #fff3cd; color: #856404; }
        .status-under_review { background-color: #cfe2ff; color: #084298; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h2>${report.title}</h2>
        </div>
        <div class="content">
          <p>Dear Team,</p>
          <p>A new report has been generated and is available for review.</p>
          
          <div class="info-row">
            <span class="info-label">Report Type:</span>
            <span>${report.type}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Status:</span>
            <span class="status-badge status-${report.status}">${report.status.toUpperCase()}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Created By:</span>
            <span>${createdBy}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Period:</span>
            <span>${periodInfo}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Created At:</span>
            <span>${new Date(report.createdAt).toLocaleString()}</span>
          </div>
          
          ${
            report.data
              ? `
          <p style="margin-top: 20px;">
            <strong>Report Summary:</strong>
          </p>
          <pre style="background-color: white; padding: 10px; border-radius: 3px; overflow-x: auto;">${JSON.stringify(report.data, null, 2)}</pre>
          `
              : ''
          }
          
          <p style="margin-top: 20px;">
            Please review the attached report for more details.
          </p>
        </div>
        <div class="footer">
          <p>This is an automated email from OpsDash Reporting System</p>
          <p>Generated on ${new Date().toLocaleString()}</p>
        </div>
      </div>
    </body>
    </html>
  `;

  const attachments = [];
  if (includePDF && report.pdfPath) {
    try {
      // Check if PDF file exists
      await fs.access(report.pdfPath);
      attachments.push({
        filename: `report-${reportId}.pdf`,
        path: report.pdfPath,
      });
    } catch (error) {
      // PDF missing; send email without attachment
    }
  }

  await sendEmail({
    to: recipients,
    subject: `OpsDash Report: ${report.title}`,
    html: htmlContent,
    text: `Report: ${report.title}\nType: ${report.type}\nStatus: ${report.status}\nCreated By: ${createdBy}\nPeriod: ${periodInfo}`,
    attachments: attachments.length > 0 ? attachments : undefined,
  });

  // Update report with email sent timestamp
  report.emailSentAt = new Date();
  report.emailRecipients = recipients;
  await report.save();
};
