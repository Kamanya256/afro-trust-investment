#!/usr/bin/env python3

from pathlib import Path
from datetime import datetime
import shutil
import os

os.umask(0o077)

ROOT = Path.home() / "Desktop/afro-trust-investments"

PAGE = ROOT / "frontend/src/pages/HomePage.jsx"

BACKUP = (
    Path.home()
    / "afro-trust-secure-backups"
    / ("063c0-" + datetime.now().strftime(
        "%Y%m%d-%H%M%S-%f"
    ))
)

print("=" * 65)
print("AFRO TRUST INVESTMENTS")
print("PHASE 063C.0 - PROPERTY FIRST HOMEPAGE")
print("=" * 65)

source = PAGE.read_text(encoding="utf-8")

if "AFRO_PROPERTY_FIRST_063C0" in source:
    raise SystemExit("Phase already installed.")

def replace_once(text, old, new):
    if text.count(old) != 1:
        raise RuntimeError(
            "Unexpected source structure: " + old[:100]
        )
    return text.replace(old, new, 1)

# 1. Add catalogue display controls.

source = replace_once(
    source,
    '  const [purpose, setPurpose] = useState("All");',
    '''  const [purpose, setPurpose] = useState("All");

  // AFRO_PROPERTY_FIRST_063C0
  const [propertyType, setPropertyType] = useState("All");
  const [visibleCount, setVisibleCount] = useState(12);

  useEffect(() => {
    setVisibleCount(12);
  }, [q, purpose, propertyType]);'''
)

# 2. Extend existing property filters.

source = replace_once(
    source,
    '''          purposeMatches &&
          searchMatches''',
    '''          purposeMatches &&
          searchMatches &&
          (
            propertyType === "All" ||
            property.type === propertyType
          )'''
)

source = replace_once(
    source,
    '''    [properties, q, purpose]
  );''',
    '''    [properties, q, purpose, propertyType]
  );'''
)

# 3. Extract the existing property catalogue.

start_marker = "        {/* PROPERTY DISCOVERY */}"
end_marker = "        {/* SERVICES INTRODUCTION */}"

assert source.count(start_marker) == 1
assert source.count(end_marker) == 1

start = source.index(start_marker)
end = source.index(end_marker, start)

catalogue = source[start:end]

source = source[:start] + source[end:]

# 4. Improve the property catalogue heading.

catalogue = replace_once(
    catalogue,
    "<h2>Properties for you</h2>",
    "<h2>Explore Available Properties</h2>"
)

catalogue = replace_once(
    catalogue,
    '''Start near your preferred location,
                then explore opportunities across Uganda.''',
    '''Discover houses, apartments, land and commercial
                properties for sale, rent and lease across Uganda.'''
)

# 5. Add catalogue filters.

filter_panel = '''
          <div
            className="afro-home-property-filters"
            aria-label="Filter available properties"
          >
            <div className="afro-home-purpose-tabs">
              {["All", "For Sale", "For Rent", "For Lease"]
                .map(item => (
                  <button
                    type="button"
                    key={item}
                    aria-pressed={purpose === item}
                    className={
                      purpose === item ? "active" : ""
                    }
                    onClick={() => setPurpose(item)}
                  >
                    {item === "All" ? "All properties" : item}
                  </button>
                ))}
            </div>

            <div className="afro-home-filter-inputs">
              <label>
                <span>Property type</span>
                <select
                  value={propertyType}
                  onChange={event =>
                    setPropertyType(event.target.value)
                  }
                >
                  <option value="All">All property types</option>
                  {Object.values(PROPERTY_TYPES).map(type => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>Location or keyword</span>
                <input
                  type="search"
                  value={q}
                  placeholder="Search Kampala, Entebbe, land..."
                  onChange={event => setQ(event.target.value)}
                />
              </label>

              <button
                type="button"
                className="afro-home-reset"
                onClick={() => {
                  setQ("");
                  setPurpose("All");
                  setPropertyType("All");
                  setVisibleCount(12);
                }}
              >
                Reset filters
              </button>
            </div>

            {!propertiesLoading && !propertiesError && (
              <p
                className="afro-home-result-count"
                aria-live="polite"
              >
                Showing {Math.min(visibleCount, filtered.length)}
                {" of "}{filtered.length} matching properties
              </p>
            )}
          </div>

'''

catalogue = replace_once(
    catalogue,
    "          {propertiesLoading ? (",
    filter_panel + "          {propertiesLoading ? ("
)

# 6. Limit initially rendered cards.

catalogue = replace_once(
    catalogue,
    "{filtered.map((property) => (",
    "{filtered.slice(0, visibleCount).map((property) => ("
)

catalogue = replace_once(
    catalogue,
    '{(q || purpose !== "All") && (',
    '{(q || purpose !== "All" || propertyType !== "All") && ('
)

catalogue = replace_once(
    catalogue,
    '''                    setPurpose("All");
                  }}''',
    '''                    setPurpose("All");
                    setPropertyType("All");
                  }}'''
)

# 7. Add the Load More button.

load_more = '''
          {!propertiesLoading &&
            !propertiesError &&
            filtered.length > visibleCount && (
              <div className="afro-home-load-more">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount(count => count + 12)
                  }
                >
                  Load more properties
                  <ArrowRight size={18} />
                </button>
              </div>
          )}
'''

closing = catalogue.rfind("        </section>")

assert closing != -1

catalogue = (
    catalogue[:closing]
    + load_more
    + catalogue[closing:]
)

# 8. Insert catalogue immediately after hero.

source = replace_once(
    source,
    "        <CorporateHomeSections />",
    catalogue + "        <CorporateHomeSections />"
)

# 9. Add scoped homepage styles.

css = '''
.afro-next-home .afro-home-property-filters {
  margin: 20px 0 28px;
  padding: 20px;
  background: #f7f9fc;
  border: 1px solid #dce4ec;
  border-radius: 14px;
}

.afro-next-home .afro-home-purpose-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 18px;
}

.afro-next-home .afro-home-purpose-tabs button {
  padding: 11px 20px;
  background: #ffffff;
  color: #102a43;
  border: 1px solid #dce4ec;
  border-radius: 8px;
  font-weight: 700;
  cursor: pointer;
}

.afro-next-home .afro-home-purpose-tabs button.active {
  background: #102a43;
  border-color: #102a43;
  color: #ffffff;
  box-shadow: inset 0 -3px #e89024;
}

.afro-next-home .afro-home-filter-inputs {
  display: grid;
  grid-template-columns: 1fr 1.5fr auto;
  gap: 14px;
  align-items: end;
}

.afro-next-home .afro-home-filter-inputs label {
  display: grid;
  gap: 7px;
  min-width: 0;
  color: #102a43;
  font-size: 13px;
  font-weight: 700;
}

.afro-next-home .afro-home-filter-inputs input,
.afro-next-home .afro-home-filter-inputs select {
  box-sizing: border-box;
  width: 100%;
  min-height: 46px;
  padding: 10px 13px;
  background: #ffffff;
  border: 1px solid #ccd7e2;
  border-radius: 8px;
  color: #102a43;
  font: inherit;
}

.afro-next-home .afro-home-reset {
  min-height: 46px;
  padding: 10px 16px;
  border: 1px solid #ccd7e2;
  border-radius: 8px;
  background: #ffffff;
  color: #102a43;
  font-weight: 700;
  cursor: pointer;
}

.afro-next-home .afro-home-result-count {
  margin: 16px 0 0;
  font-size: 13px;
  color: #52677d;
}

.afro-next-home .afro-home-load-more {
  display: flex;
  justify-content: center;
  margin: 32px 0 12px;
}

.afro-next-home .afro-home-load-more button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 15px 28px;
  background: #102a43;
  border: 0;
  border-bottom: 3px solid #e89024;
  border-radius: 9px;
  color: #ffffff;
  font-weight: 700;
  cursor: pointer;
}

.afro-next-home .afro-home-property-filters button:focus-visible,
.afro-next-home .afro-home-property-filters input:focus-visible,
.afro-next-home .afro-home-property-filters select:focus-visible,
.afro-next-home .afro-home-load-more button:focus-visible {
  outline: 3px solid #e89024;
  outline-offset: 3px;
}

@media (max-width: 700px) {
  .afro-next-home .afro-home-filter-inputs {
    grid-template-columns: 1fr;
  }

  .afro-next-home .afro-home-property-filters {
    padding: 14px;
  }

  .afro-next-home .afro-home-purpose-tabs button {
    flex: 1 1 40%;
    padding: 10px;
  }
}
'''

CSS = (
    ROOT
    / "frontend/src/styles/public/home-property-first.css"
)

if CSS.exists():
    raise SystemExit("Stopped: stylesheet already exists.")

source = replace_once(
    source,
    'import "../styles/public/home-footer-v9.css";',
    '''import "../styles/public/home-footer-v9.css";
import "../styles/public/home-property-first.css";'''
)

# 10. Verify section order before installation.

assert source.count('id="properties"') == 1

assert (
    source.index("{/* HERO */}")
    < source.index("{/* PROPERTY DISCOVERY */}")
    < source.index("<CorporateHomeSections />")
)

destination = BACKUP / PAGE.relative_to(ROOT)
destination.parent.mkdir(parents=True, exist_ok=True)

shutil.copy2(PAGE, destination)

try:
    CSS.write_text(css, encoding="utf-8")
    PAGE.write_text(source, encoding="utf-8")

except Exception:
    shutil.copy2(destination, PAGE)

    if CSS.exists():
        CSS.unlink()

    raise

print("PASS: Property catalogue moved below hero.")
print("PASS: Property filters installed.")
print("PASS: Load more properties installed.")
print("PASS: Existing homepage sections preserved.")
print("PASS: Existing property cards preserved.")
print("Backup:", BACKUP)
print("No database changes.")
print("No backend changes.")
