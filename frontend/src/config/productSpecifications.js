export const commonSpecificationFields = [
  { key: "material", label: "Material" },
  { key: "colour", label: "Colour" },
  { key: "finish", label: "Finish" },
  { key: "dimensions", label: "Dimensions" },
  { key: "weight", label: "Weight" },
  { key: "packaging", label: "Packaging" },
];

export const categorySpecificationFields = {
  "cement": [
    { key: "cement_type", label: "Cement Type" },
    { key: "strength_grade", label: "Strength Grade" },
    { key: "package_weight", label: "Package Weight", placeholder: "50 kg" },
  ],

  "roofing-materials": [
    { key: "material", label: "Material" },
    { key: "gauge", label: "Gauge" },
    { key: "length", label: "Length", placeholder: "3 metres" },
    { key: "width", label: "Width", placeholder: "1 metre" },
    { key: "colour", label: "Colour" },
    { key: "finish", label: "Finish" },
  ],

  "steel-reinforcement": [
    { key: "steel_grade", label: "Steel Grade" },
    { key: "diameter", label: "Diameter", placeholder: "12 mm" },
    { key: "length", label: "Length", placeholder: "12 metres" },
    { key: "material", label: "Material" },
  ],

  "sand": [
    { key: "sand_type", label: "Sand Type" },
    { key: "source", label: "Source" },
    { key: "grading", label: "Grading" },
  ],

  "paint-finishes": [
    { key: "colour", label: "Colour" },
    { key: "finish", label: "Finish" },
    { key: "volume", label: "Volume", placeholder: "20 litres" },
    { key: "coverage", label: "Coverage", placeholder: "Square metres per litre" },
  ],

  "plumbing-materials": [
    { key: "material", label: "Material" },
    { key: "diameter", label: "Diameter" },
    { key: "pressure_rating", label: "Pressure Rating" },
    { key: "length", label: "Length" },
  ],

  "electrical-materials": [
    { key: "cable_size", label: "Cable Size" },
    { key: "conductor_material", label: "Conductor Material" },
    { key: "voltage_rating", label: "Voltage Rating" },
    { key: "length", label: "Length" },
  ],

  "tiles-flooring": [
    { key: "length", label: "Length" },
    { key: "width", label: "Width" },
    { key: "thickness", label: "Thickness" },
    { key: "finish", label: "Finish" },
    { key: "material", label: "Material" },
  ],
};

export function getSpecificationFields(categorySlug) {
  return (
    categorySpecificationFields[categorySlug] ||
    commonSpecificationFields
  );
}
