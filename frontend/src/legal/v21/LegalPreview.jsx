import { ConsentPreview } from "./ConsentFields";

import React from "react";
import { Link, useLocation } from "react-router-dom";
import policies from "./policies.json";
import manifest from "./release-manifest.json";
import "./legal-preview.css";

const BASE = "/legal-preview";

const links = [
    ["/privacy", "Privacy Policy"],
    ["/terms", "Terms and Conditions"],
    ["/cookies", "Cookie Policy"],
    ["/account-terms", "Account Agreement"]
];

function LegalNavigation() {
    return (
        <nav className="af21-navigation"
             aria-label="Legal documents">
            {links.map(([path, label]) => (
                <Link key={path} to={BASE + path}>
                    {label}
                </Link>
            ))}
        </nav>
    );
}

function PreviewFooter() {
    return (
        <section className="af21-footer"
                 aria-label="Proposed legal footer">
            <h2>AFRO TRUST INVESTMENTS</h2>

            <p>
                Connecting buyers, sellers,
                investors and professionals.
            </p>

            <h3>Legal &amp; Privacy</h3>

            <LegalNavigation />

            <p>
                Cookie preferences will be connected
                to the existing preference manager.
            </p>

            <Link to="/contact">Contact us</Link>

            <p>
                © {new Date().getFullYear()}
                {" "}Afro Trust Investments.
                All rights reserved.
            </p>
        </section>
    );
}

export default function LegalPreview059B() {

    const { pathname } = useLocation();

    const route = pathname
        .slice(BASE.length)
        .replace(/\/+$/, "") || "/";

    const policy = policies[route];

    return (
        <main className="afro-legal-preview-059b">

            <div className="af21-warning">
                Development preview — Version 2.1.
                Pending formal adoption.
                No legal acceptance is recorded here.
            </div>

            <Link to="/">Return to homepage</Link>

            <header className="af21-header">
                <div>AFRO TRUST INVESTMENTS</div>
                <h1>
                    {policy
                        ? policy[0]
                        : "Legal and Privacy Centre"}
                </h1>

                <p>
                    Legal Framework Version
                    {" "}{manifest.bundleVersion}
                </p>
            </header>

            <LegalNavigation />

            {policy ? (
                <article className="af21-document">
                    {policy[1]
                        .split("\n")
                        .filter(line => line.trim())
                        .map((line, index) => {

                            const separator =
                                line.indexOf("|");

                            if (separator < 0) {
                                return (
                                    <p key={index}>
                                        {line}
                                    </p>
                                );
                            }

                            const heading = line
                                .slice(0, separator);

                            const body = line
                                .slice(separator + 1);

                            return (
                                <section key={index}>
                                    <h2>{heading}</h2>
                                    <p>{body}</p>
                                </section>
                            );
                        })}
                </article>
            ) : (
                <article className="af21-document">
                    <h2>Welcome to our Legal Centre</h2>
                    <p>
                        Review the proposed policies
                        governing the Afro Trust
                        Investments marketplace.
                    </p>

                    {links.map(([path, label]) => (
                        <section key={path}>
                            <h2>
                                <Link to={BASE + path}>
                                    {label}
                                </Link>
                            </h2>
                            <p>{policies[path][0]}</p>
                        </section>
                    ))}
                </article>
            )}

            {route === "/account-terms" && <ConsentPreview />}

            <PreviewFooter />

        </main>
    );
}
