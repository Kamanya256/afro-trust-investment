import React from "react";

export default function DocumentPrintButton({
  targetRef,
  paper = "A4"
}) {
  function printDocument() {
    const source = targetRef.current;
    if (!source) return;

    const frame = document.createElement("iframe");

    frame.title = "Draft business document";
    frame.style.cssText =
      "position:fixed;width:0;height:0;border:0;right:0;bottom:0";

    document.body.appendChild(frame);

    const doc = frame.contentDocument;
    const style = doc.createElement("style");

    const size = String(paper).split("_")[0];
    const landscape = String(paper).includes("LANDSCAPE");

    const allowed = ["A4", "A5", "A6"];
    const pageSize = allowed.includes(size) ? size : "A4";

    style.textContent = `
      @page {
        size: ${pageSize} ${landscape ? "landscape" : "portrait"};
        margin: 12mm;
      }

      body {
        margin: 0;
        font-family: Arial, sans-serif;
        color: #17243b;
      }

      .bd-preview-paper {
        padding: 12px;
      }

      .bd-preview-top,
      .bd-preview-summary p {
        display: flex;
        justify-content: space-between;
        gap: 15px;
      }

      .bd-preview-customer {
        margin: 20px 0;
      }

      .bd-preview-customer span,
      .bd-preview-top small,
      .bd-preview-type small {
        display: block;
        margin-top: 5px;
      }

      .bd-preview-table {
        width: 100%;
        border-collapse: collapse;
      }

      .bd-preview-table th,
      .bd-preview-table td {
        padding: 8px;
        text-align: left;
        border-bottom: 1px solid #ddd;
      }

      .bd-preview-summary {
        max-width: 320px;
        margin: 20px 0 0 auto;
      }

      .bd-preview-paper footer {
        margin-top: 35px;
        text-align: center;
      }

      .bd-business-logo {
        max-width: 120px;
        max-height: 75px;
      }

      .bd-theme-classic {
        font-family: Georgia, serif;
      }

      .bd-theme-compact {
        font-size: 12px;
      }
    `;

    doc.head.appendChild(style);
    doc.body.appendChild(source.cloneNode(true));

    frame.contentWindow.addEventListener(
      "afterprint",
      () => setTimeout(() => frame.remove(), 1000)
    );

    setTimeout(() => {
      try {
        frame.contentWindow.focus();
        frame.contentWindow.print();
      } catch {
        frame.remove();
        window.alert("Unable to open the print dialog.");
      }
    }, 300);
  }

  return (
    <button
      type="button"
      className="bd-secondary-button"
      onClick={printDocument}
    >
      Print / Save as PDF
    </button>
  );
}
