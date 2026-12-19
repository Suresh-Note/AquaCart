"use client";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { stages } from "../lib/fulfillment";
import {
  money,
  sum,
  dateTime,
  tier,
  shortId,
  matches,
  type Order,
} from "./operations";
import { Badge, Field, Filters, Records } from "./Records";
import OrderActions from "./OrderActions";

function OrderDetails({ row }: { row: Order }) {
  const addr = row.deliveryAddress;
  const lines = row.items?.length ? row.items : [row];
  return (
    <div className="detail">
      <dl>
        <Field label="Order ID">{row.id}</Field>
        <Field label="Buyer ID">{row.buyerId}</Field>
        <Field label="Placed">{dateTime(row.createdAt)}</Field>
        <Field label="Last status change">
          {dateTime(row.statusUpdatedAt ?? row.createdAt)}
        </Field>
        <Field label="Delivery address">{addr?.text}</Field>
        <Field label="Delivery coordinates">
          {addr && (
            <a
              href={
                "https://www.openstreetmap.org/?mlat=" +
                addr.latitude +
                "&mlon=" +
                addr.longitude +
                "#map=17/" +
                addr.latitude +
                "/" +
                addr.longitude
              }
              target="_blank"
              rel="noreferrer"
            >
              <MapPin size={14} /> {addr.latitude}, {addr.longitude}
            </a>
          )}
        </Field>
        <Field label="Payment method">
          {row.paymentMethod === "cod" ? "Cash on delivery" : row.paymentMethod}
        </Field>
        <Field label={row.paymentStatus === "due" ? "Balance due" : "Paid on"}>
          {row.paymentStatus === "due"
            ? money(row.amountPaise)
            : dateTime(row.paidAt)}
        </Field>
        {row.collectedBy && (
          <Field label="Collected by">{row.collectedBy}</Field>
        )}
      </dl>
      <div className="lines">
        {lines.map((item, i) => (
          <div key={i}>
            <div>
              <b>{item.productName}</b>
              <small>{item.productId}</small>
            </div>
            <span>
              {item.quantity} × {money(item.unitPricePaise)}
            </span>
            <strong>{money(item.amountPaise)}</strong>
          </div>
        ))}
        <div>
          <b>Total · {row.quantity} units</b>
          <strong>{money(row.amountPaise)}</strong>
        </div>
      </div>
      <OrderActions
        id={row.id}
        status={row.orderStatus}
        amountDue={row.paymentStatus === "due" ? row.amountPaise : 0}
      />
    </div>
  );
}

export default function LiveOrders({
  rows,
  recent = false,
  initial = "",
}: {
  rows: Order[];
  recent?: boolean;
  initial?: string;
}) {
  const [search, setSearch] = useState(""),
    [filter, setFilter] = useState(initial),
    [payment, setPayment] = useState(""),
    [channel, setChannel] = useState("");
  const list = recent
    ? rows.slice(0, 5)
    : rows.filter(
        (o) =>
          (!filter || filter === o.orderStatus) &&
          (!payment || payment === o.paymentStatus) &&
          (!channel || channel === tier(o)) &&
          matches(
            search,
            o.id,
            shortId(o.id),
            o.buyerId,
            o.deliveryAddress?.text,
            o.productName,
            ...(o.items ?? []).map((i) => i.productName),
          ),
      );
  return (
    <>
      {!recent && (
        <>
          <Filters
            {...{ search, setSearch, filter, setFilter }}
            options={stages}
            placeholder="Search order, buyer ID, product or address"
          >
            <select
              aria-label="Payment"
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              <option value="">All payments</option>
              <option value="paid">Paid</option>
              <option value="due">Due</option>
            </select>
            <select
              aria-label="Price tier"
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
            >
              <option value="">All pricing</option>
              <option>Retail</option>
              <option>Wholesale</option>
            </select>
          </Filters>
          <div className="totals">
            <span>
              <b>{list.length}</b> orders
            </span>
            <span>
              <b>{list.reduce((n, r) => n + r.quantity, 0)}</b> units
            </span>
            <span>{money(sum(list))} total</span>
            <span>
              {money(sum(list.filter((r) => r.paymentStatus === "paid")))}{" "}
              collected
            </span>
            <span>
              {money(sum(list.filter((r) => r.paymentStatus === "due")))} due
            </span>
          </div>
        </>
      )}
      <Records
        data={list}
        headings={[
          "Order ID",
          "Product",
          "Pricing",
          "Qty",
          "Total",
          "Payment",
          "Status",
        ]}
        empty="No orders yet"
        filtered={!!(search || filter || payment || channel)}
        cells={(o) => [
          <div title={o.id}>
            <b>{shortId(o.id)}</b>
            <small>{dateTime(o.createdAt)}</small>
          </div>,
          <div className="product">
            {/^[a-z0-9-]+$/.test(o.productId ?? "") && (
              <img
                alt=""
                width={40}
                height={40}
                src={"/catalog-images/" + o.productId + ".jpg"}
                onError={(e) => {
                  e.currentTarget.hidden = true;
                }}
              />
            )}
            <span>{o.productName}</span>
          </div>,
          tier(o),
          o.quantity,
          <b>{money(o.amountPaise)}</b>,
          <Badge value={o.paymentStatus} />,
          <Badge value={o.orderStatus} />,
        ]}
        details={(row) => <OrderDetails row={row} />}
      />
    </>
  );
}
