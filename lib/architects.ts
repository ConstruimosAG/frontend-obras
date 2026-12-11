export interface FixedArchitectOption {
  id: number;
  name: string;
}

// Lista fija de arquitectos/responsables para la obra. No vienen de Campus:
// los datos reales de Campus (rol "architect") son de prueba, así que esta
// lista fija es la fuente real hasta que eso cambie.
export const FIXED_ARCHITECTS: FixedArchitectOption[] = [
  { id: 1, name: "ARQ. JUAN CARLOS PARDO" },
  { id: 2, name: "ARQ. DAVID ZULUAGA" },
  { id: 3, name: "ARQ. JUANITA ECHEVERRY" },
  { id: 4, name: "ING. WILLIAM GOMEZ" },
  { id: 5, name: "ING. IVONNE GONZALEZ" },
  { id: 6, name: "SR. JOSE BUITRAGO" },
  { id: 7, name: "ARQ. ALEXANDER TORRES" },
  { id: 8, name: "ARQ. JOHNNY TASCON" },
  { id: 9, name: "ARQ. OSCAR RICARDO ACOSTA" },
  { id: 10, name: "ING. JAVIER BELALCAZAR" },
  { id: 11, name: "SRA. GINA ASTRID MORALES" },
  { id: 12, name: "ING. CARLOS ARDILA" },
  { id: 13, name: "SRA. CAROLINA BARRERA" },
  { id: 14, name: "SR. CARLOS CASTIBLANCO" },
  { id: 15, name: "SR. ALVARO ACHURY" },
  { id: 16, name: "SRA. ANGELA CARO" },
  { id: 17, name: "SR. DIEGO GARCIA" },
  { id: 18, name: "SRA. ANGIE GISELLE RODRIGUEZ" },
];

export const OTHER_ARCHITECT_VALUE = "otro";
