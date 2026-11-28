import React from "react";
import {
  UNITS,
  roundMoney,
  formatDocumentMoney
} from "./documentCalculations";

export default function DocumentItemsTable({
  items,
  setItems,
  linked,
  currency
}) {
  function update(index, field, value) {
    setItems(current => current.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    ));
  }

  return (
    <section className="bd-panel">
      <div className="bd-section-heading">
        <div>
          <h3>Products & Services</h3>
          <p>Add the items appearing on this document.</p>
        </div>
      </div>

      <div className="bd-items">
        {items.map((item, index) => (
          <div className="bd-item-card" key={index}>
            <div className="bd-item-title">
              <strong>Item {index + 1}</strong>
              <button
                type="button"
                className="bd-text-button"
                disabled={items.length === 1}
                onClick={() => setItems(current =>
                  current.filter((_, i) => i !== index)
                )}
              >
                Remove
              </button>
            </div>

            <div className="bd-fields">
              <label className="bd-wide">
                Description
                <input
                  required
                  maxLength={500}
                  value={item.description}
                  onChange={e =>
                    update(index, "description", e.target.value)
                  }
                  placeholder="Product or service description"
                />
              </label>

              <label>
                Quantity
                <input
                  required
                  type="number"
                  min="0.001"
                  step="any"
                  value={item.quantity}
                  onChange={e =>
                    update(index, "quantity", e.target.value)
                  }
                />
              </label>

              <label>
                Unit
                <select
                  value={item.unit}
                  onChange={e =>
                    update(index, "unit", e.target.value)
                  }
                >
                  {UNITS.map(unit => (
                    <option key={unit} value={unit}>
                      {unit.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Unit Price
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={item.unit_price}
                  onChange={e =>
                    update(index, "unit_price", e.target.value)
                  }
                />
              </label>

              <label>
                Tax %
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  disabled={linked}
                  value={linked ? "0" : item.tax_rate}
                  onChange={e =>
                    update(index, "tax_rate", e.target.value)
                  }
                />
              </label>

              <label className="bd-checkbox">
                <input
                  type="checkbox"
                  disabled={linked}
                  checked={!linked && item.tax_inclusive}
                  onChange={e =>
                    update(index, "tax_inclusive", e.target.checked)
                  }
                />
                Tax inclusive
              </label>
            </div>

            <div className="bd-line-total">
              Line amount:
              <strong>
                {formatDocumentMoney(
                  roundMoney(
                    Number(item.quantity || 0) *
                    Number(item.unit_price || 0)
                  ),
                  currency
                )}
              </strong>
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        className="bd-secondary-button"
        onClick={() => setItems(current => [
          ...current,
          {
            description: "",
            quantity: "1",
            unit_price: "0",
            unit: "item",
            tax_rate: "0",
            tax_inclusive: false
          }
        ])}
      >
        + Add Item
      </button>
    </section>
  );
}
