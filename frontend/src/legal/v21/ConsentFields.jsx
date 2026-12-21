
import React, { useState } from "react";
import { Link } from "react-router-dom";
import manifest from "./release-manifest.json";
import "./consent-fields.css";

export const LEGAL_VERSION = manifest.bundleVersion;

export const EMPTY_CONSENT = Object.freeze({
    accept_terms: false,
    accept_account_terms: false,
    acknowledge_privacy: false
});

export function consentComplete(value) {
    return (
        value?.accept_terms === true &&
        value?.accept_account_terms === true &&
        value?.acknowledge_privacy === true
    );
}

export function buildConsentPayload(value) {

    if (!consentComplete(value)) {
        throw new Error(
            "Review and accept the required agreements."
        );
    }

    return {
        version: LEGAL_VERSION,
        accept_terms: true,
        accept_account_terms: true,
        acknowledge_privacy: true
    };
}

export function ConsentFields({
    value,
    onChange,
    disabled = false,
    base = ""
}) {

    function setField(name, checked) {
        onChange({
            ...value,
            [name]: checked
        });
    }

    function documentLink(path, label) {
        return (
            <Link
                to={base + path}
                target="_blank"
                rel="noopener noreferrer"
            >
                {label}
            </Link>
        );
    }

    return (
        <fieldset
            className="af21-consent"
            disabled={disabled}
        >
            <legend>
                Account agreements
            </legend>

            <p>
                Please review the following documents
                before continuing.
            </p>

            <div className="af21-consent-version">
                Legal framework v{LEGAL_VERSION}
            </div>

            <label className="af21-consent-option">
                <input
                    type="checkbox"
                    checked={value.accept_terms}
                    onChange={event =>
                        setField(
                            "accept_terms",
                            event.target.checked
                        )
                    }
                    required
                />

                <span>
                    I agree to the{" "}
                    {documentLink(
                        "/terms",
                        "General Terms and Conditions"
                    )}.
                </span>
            </label>

            <label className="af21-consent-option">
                <input
                    type="checkbox"
                    checked={value.accept_account_terms}
                    onChange={event =>
                        setField(
                            "accept_account_terms",
                            event.target.checked
                        )
                    }
                    required
                />

                <span>
                    I confirm that I am at least
                    18 years old and agree to the{" "}
                    {documentLink(
                        "/account-terms",
                        "Account Registration and Access Agreement"
                    )}.
                </span>
            </label>

            <label className="af21-consent-option">
                <input
                    type="checkbox"
                    checked={value.acknowledge_privacy}
                    onChange={event =>
                        setField(
                            "acknowledge_privacy",
                            event.target.checked
                        )
                    }
                    required
                />

                <span>
                    I acknowledge that I have
                    been provided with the{" "}
                    {documentLink(
                        "/privacy",
                        "Privacy and Data Protection Policy"
                    )}.
                </span>
            </label>

            <p className="af21-consent-note">
                Acknowledging the Privacy Policy
                does not constitute consent to
                optional advertising or tracking.
            </p>

            <p className="af21-consent-note">
                Learn more in our{" "}
                {documentLink(
                    "/cookies",
                    "Cookie and Browser Storage Policy"
                )}.
            </p>

        </fieldset>
    );
}

export function ConsentPreview() {

    const [value, setValue] = useState({
        ...EMPTY_CONSENT
    });

    const [result, setResult] = useState(null);

    function update(next) {
        setValue(next);
        setResult(null);
    }

    return (
        <section className="af21-consent-preview">

            <h2>Registration and Login Consent</h2>

            <p>
                Development demonstration only.
                No acceptance is submitted to the server.
            </p>

            <form
                onSubmit={event => {
                    event.preventDefault();

                    if (consentComplete(value)) {
                        setResult(
                            buildConsentPayload(value)
                        );
                    }
                }}
            >

                <ConsentFields
                    value={value}
                    onChange={update}
                    base="/legal-preview"
                />

                <button
                    type="submit"
                    disabled={!consentComplete(value)}
                >
                    Accept and continue — Preview
                </button>

                <button
                    type="button"
                    onClick={() =>
                        update({...EMPTY_CONSENT})
                    }
                >
                    Reset
                </button>

            </form>

            {result && (
                <div role="status">

                    <p>
                        All required agreements
                        have been selected.
                        No database record was created.
                    </p>

                    <pre>
                        {JSON.stringify(result, null, 2)}
                    </pre>

                </div>
            )}

        </section>
    );
}
