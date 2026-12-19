"use client";

import { useState } from "react";
import DealerApplications from "./DealerApplications";
import ServiceDesk from "./ServiceDesk";
import LiveOrders from "./LiveOrders";

const sections = ["Orders", "Dealers", "Service desk"] as const;
type Section = (typeof sections)[number];

const metrics: Record<Section, string> = {
  Orders: "Customer and dealer orders",
  Dealers: "Dealer applications",
  "Service desk": "Service requests",
};

export default function Dashboard() {
  const [section, setSection] = useState<Section>("Orders");
  return (
    <>
      <header className="masthead">
        <div className="bar">
          <span className="brand">
            <i aria-hidden="true" />
            AquaCart
          </span>
          <span className="division">Operations</span>
        </div>
      </header>
      <main>
        <div className="heading">
          <h1>Admin dashboard</h1>
          <span className="mode">Admin account</span>
        </div>
        <div className="cards" aria-label="Dashboard sections">
          {sections.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === section}
              aria-controls="records"
              className="metric"
              onClick={() => setSection(name)}
            >
              <span>{metrics[name]}</span>
              <strong>
                {name === "Orders"
                  ? "View"
                  : name === "Dealers"
                    ? "Review"
                    : "Open"}
              </strong>
            </button>
          ))}
        </div>
        <section id="records" aria-labelledby="section-title">
          <div className="sectionTitle">
            <h2 id="section-title">{section}</h2>
            <span>
              {section === "Orders"
                ? "Live orders"
                : section === "Dealers"
                  ? "Live applications"
                  : "Live bookings"}
            </span>
          </div>
          {section === "Orders" ? (
            <LiveOrders />
          ) : section === "Dealers" ? (
            <DealerApplications />
          ) : (
            <ServiceDesk />
          )}
        </section>
      </main>
    </>
  );
}
