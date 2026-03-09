import puppeteer from 'puppeteer';
import path from 'path';
import fs from 'fs/promises';
import Report, { IReport } from '../models/Report';

const PDF_OUTPUT_DIR =
  process.env.PDF_OUTPUT_DIR || path.join(process.cwd(), 'pdfs');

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

// Ensure PDF directory exists
const ensurePdfDirectory = async (): Promise<void> => {
  try {
    await fs.mkdir(PDF_OUTPUT_DIR, { recursive: true });
  } catch (error) {
    throw new Error(
      `Failed to create PDF directory: ${getErrorMessage(error)}`
    );
  }
};

export const generateReportPDF = async (reportId: string): Promise<string> => {
  await ensurePdfDirectory();

  const report = await Report.findById(reportId).populate(
    'createdBy',
    'name email'
  );
  if (!report) {
    throw new Error('Report not found');
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();

    // Generate HTML content
    const htmlContent = generateReportHTML(report);

    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    const pdfPath = path.join(
      PDF_OUTPUT_DIR,
      `report-${reportId}-${Date.now()}.pdf`
    );

    await page.pdf({
      path: pdfPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '20mm',
        right: '15mm',
        bottom: '20mm',
        left: '15mm',
      },
    });

    // Update report with PDF path
    report.pdfPath = pdfPath;
    await report.save();

    return pdfPath;
  } finally {
    await browser.close();
  }
};

const generateReportHTML = (report: IReport): string => {
  const createdBy = getPopulatedUserName(report.createdBy as unknown);
  const periodInfo =
    report.periodStart && report.periodEnd
      ? `${new Date(report.periodStart).toLocaleDateString()} - ${new Date(report.periodEnd).toLocaleDateString()}`
      : 'N/A';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>${report.title}</title>
      <style>
        body {
          font-family: Arial, sans-serif;
          line-height: 1.6;
          color: #333;
          padding: 20px;
        }
        .header {
          border-bottom: 3px solid #0066cc;
          padding-bottom: 20px;
          margin-bottom: 30px;
        }
        .header h1 {
          color: #0066cc;
          margin: 0;
        }
        .meta-info {
          background-color: #f5f5f5;
          padding: 15px;
          border-radius: 5px;
          margin-bottom: 20px;
        }
        .meta-info table {
          width: 100%;
          border-collapse: collapse;
        }
        .meta-info td {
          padding: 8px;
          border-bottom: 1px solid #ddd;
        }
        .meta-info td:first-child {
          font-weight: bold;
          width: 30%;
        }
        .content {
          margin-top: 30px;
        }
        .data-section {
          margin-top: 20px;
        }
        .data-section h3 {
          color: #0066cc;
          border-bottom: 1px solid #ddd;
          padding-bottom: 10px;
        }
        .footer {
          margin-top: 50px;
          padding-top: 20px;
          border-top: 1px solid #ddd;
          text-align: center;
          color: #666;
          font-size: 12px;
        }
        .status-badge {
          display: inline-block;
          padding: 5px 15px;
          border-radius: 20px;
          font-weight: bold;
          font-size: 12px;
        }
        .status-draft { background-color: #e0e0e0; color: #666; }
        .status-submitted { background-color: #fff3cd; color: #856404; }
        .status-under_review { background-color: #cfe2ff; color: #084298; }
        .status-approved { background-color: #d1e7dd; color: #0f5132; }
        .status-rejected { background-color: #f8d7da; color: #842029; }
      </style>
    </head>
    <body>
      <div class="header">
        <h1>${report.title}</h1>
      </div>
      
      <div class="meta-info">
        <table>
          <tr>
            <td>Report Type:</td>
            <td>${report.type}</td>
          </tr>
          <tr>
            <td>Status:</td>
            <td><span class="status-badge status-${report.status}">${report.status.toUpperCase()}</span></td>
          </tr>
          <tr>
            <td>Created By:</td>
            <td>${createdBy}</td>
          </tr>
          <tr>
            <td>Period:</td>
            <td>${periodInfo}</td>
          </tr>
          <tr>
            <td>Created At:</td>
            <td>${new Date(report.createdAt).toLocaleString()}</td>
          </tr>
          ${
            report.approvedAt
              ? `
          <tr>
            <td>Approved At:</td>
            <td>${new Date(report.approvedAt).toLocaleString()}</td>
          </tr>
          `
              : ''
          }
        </table>
      </div>
      
      <div class="content">
        <div class="data-section">
          <h3>Report Data</h3>
          <pre style="background-color: #f5f5f5; padding: 15px; border-radius: 5px; overflow-x: auto;">${JSON.stringify(report.data || {}, null, 2)}</pre>
        </div>
      </div>
      
      <div class="footer">
        <p>Generated on ${new Date().toLocaleString()}</p>
        <p>OpsDash Reporting System</p>
      </div>
    </body>
    </html>
  `;
};

export const deleteReportPDF = async (pdfPath: string): Promise<void> => {
  try {
    await fs.unlink(pdfPath);
  } catch (error) {
    // File might not exist, ignore error
  }
};
