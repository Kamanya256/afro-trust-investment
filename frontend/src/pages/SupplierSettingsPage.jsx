import { useState } from "react";
import { Link } from "react-router-dom";
import "./supplier-settings.css";

const topics = [
  { title: "Getting started and supplier verification", steps: ["Sign in to your account and open My Business.", "Complete your business name, description, address and contact information.", "Submit any verification information requested by Afro Trust. Do not place NIN or identity documents in public product descriptions.", "Wait for approval before expecting listings to appear publicly."] },
  { title: "Adding products and services", steps: ["Open Products & Services and select the add-product action.", "Choose the correct category and enter a clear title, price, unit and description.", "Save the product, then upload real photographs of the item.", "Review the listing and submit it for moderation when required."] },
  { title: "Uploading product photographs", steps: ["Open Products & Services and select the product to edit.", "Use its image upload control to choose JPG, PNG or WebP files from your device.", "Wait for the upload to finish before leaving the page.", "Check that the image appears on the product; retry if an error is shown."] },
  { title: "Managing stock", steps: ["Open Inventory.", "Locate the relevant product and update the available quantity.", "Save your changes and confirm the updated quantity appears.", "Keep stock accurate so quotations do not promise unavailable goods."] },
  { title: "Responding to quotation requests", steps: ["Open Quotations and select a customer request.", "Check quantities, specifications, delivery requirements and availability.", "Prepare the quotation using the current quotation form.", "Review prices and conditions before submitting; accepted quotations can lead to orders."] },
  { title: "Resetting a forgotten password", steps: ["Sign out if you are currently signed in.", "Open Login and choose Forgot Password.", "Enter the email address associated with your account.", "Open the recovery email and follow the reset link.", "Choose a new strong password and sign in again. Never share a recovery link or code."] },
  { title: "Account safety and customer enquiries", steps: ["Use a strong unique password and keep your login private.", "Keep private identity and supplier contact details in approved account fields only.", "Use Afro Trust's official enquiry and quotation workflows for customer requests.", "Report suspicious requests to the platform administrator; never request off-platform payments while representing an Afro Trust transaction."] },
];

export default function SupplierSettingsPage() {
  const [open, setOpen] = useState(0);
  return <div className="supplier-settings">
    <div className="supplier-settings-head"><span>SUPPLIER PORTAL</span><h1>Settings & Help Centre</h1><p>Manage your business information, protect your account and learn how to use Afro Trust.</p></div>
    <div className="supplier-settings-actions">
      <Link to="/supplier/business">Edit business profile →</Link>
      <Link to="/forgot-password">Password recovery →</Link>
      <Link to="/supplier/products">Manage products →</Link>
      <Link to="/supplier/inventory">Manage inventory →</Link>
    </div>
    <section className="supplier-settings-guide"><h2>Supplier User Manual</h2><p>Select a topic to view step-by-step instructions.</p>
      {topics.map((topic,i)=><div className="supplier-settings-topic" key={topic.title}>
        <button type="button" aria-expanded={open===i} onClick={()=>setOpen(open===i?-1:i)}>{topic.title}<span>{open===i?"−":"+"}</span></button>
        {open===i && <ol>{topic.steps.map(step=><li key={step}>{step}</li>)}</ol>}
      </div>)}
    </section>
    <aside className="supplier-settings-note"><strong>Document and notification preferences</strong><p>Invoice branding, payment instructions and notification preferences will become editable after the Orders and Business Documents modules are connected to the database. This page does not yet save those preferences.</p></aside>
  </div>;
}
