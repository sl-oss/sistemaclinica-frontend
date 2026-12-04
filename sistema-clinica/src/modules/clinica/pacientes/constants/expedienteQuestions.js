export const YES_NO = [
  { value: "si", label: "Sí" },
  { value: "no", label: "No" },
];

export const YES_NO_NS = [
  ...YES_NO,
  { value: "no_sabe", label: "No sabe" },
];

const q = (codigo, etiqueta, tipo = "si_no", extra = {}) => ({
  codigo,
  etiqueta,
  tipo,
  ...extra,
});

export const EXPEDIENTE_SECTIONS = {
  antecedentes_medicos: {
    title: "Antecedentes médicos",
    description: "Marque Sí, No o No sabe según corresponda.",
    questions: [
      q("problemas_respiratorios", "Problemas respiratorios", "si_no_ns"),
      q("asma", "Asma", "si_no_ns"),
      q("amigdalas_adenoides", "Amígdalas / adenoides", "si_no_ns"),
      q("problemas_digestivos", "Problemas digestivos", "si_no_ns"),
      q("problemas_cardiovasculares", "Problemas cardiovasculares", "si_no_ns"),
      q("hipertension", "Hipertensión", "si_no_ns"),
      q("fiebre_reumatica", "Fiebre reumática", "si_no_ns"),
      q("problemas_sangrado", "Problemas de sangrado", "si_no_ns"),
      q("anemia", "Anemia", "si_no_ns"),
      q("perdida_peso", "Pérdida de peso", "si_no_ns"),
      q("enfermedades_renales", "Enfermedades renales", "si_no_ns"),
      q("hepatitis", "Hepatitis", "si_no_ns"),
      q("hepatitis_tipo", "Tipo de hepatitis", "select", {
        dependsOn: { codigo: "hepatitis", value: "si" },
        options: ["A", "B", "C", "D", "E", "Otro", "No especificado"],
      }),
      q("diabetes", "Diabetes", "si_no_ns"),
      q("cefaleas", "Cefaleas constantes", "si_no_ns"),
      q("problemas_vista", "Problemas de la vista (lentes)", "si_no_ns"),
      q("vacunacion_completa", "Cuadro de vacunación completo", "si_no_ns"),
      q("crisis_convulsivas", "Crisis convulsivas", "si_no_ns"),
      q("enfermedades_venereas", "Enfermedades venéreas", "si_no_ns"),
      q("vih_sida", "SIDA / VIH", "si_no_ns"),
      q("problemas_musculares", "Problemas musculares", "si_no_ns"),
      q("problemas_piel", "Problemas de la piel", "si_no_ns"),
      q("problemas_oseos", "Problemas óseos", "si_no_ns"),
      q("tuberculosis", "Tuberculosis", "si_no_ns"),
      q("tosferina", "Tosferina", "si_no_ns"),
      q("tetano", "Tétano", "si_no_ns"),
      q("rubeola", "Rubéola", "si_no_ns"),
      q("paperas", "Paperas", "si_no_ns"),
      q("varicela", "Varicela", "si_no_ns"),
      q("sarampion", "Sarampión", "si_no_ns"),
      q("crup", "Crup", "si_no_ns"),
      q("covid_19", "COVID-19", "si_no_ns"),
      q("otra_enfermedad_importante", "¿Alguna otra enfermedad que haya preocupado enormemente?", "si_no"),
      q("otra_enfermedad_detalle", "Explique", "textarea", {
        dependsOn: { codigo: "otra_enfermedad_importante", value: "si" },
      }),
    ],
  },

  experiencia_dentista: {
    title: "Experiencia con dentistas",
    questions: [
      q("primera_visita_dentista", "¿Es su primera vez que visita al dentista?"),
      q("experiencia_traumatica", "¿Ha tenido una experiencia traumática o tratamiento previo con un dentista anterior?"),
      q("experiencia_traumatica_detalle", "Explique la experiencia o tratamiento previo", "textarea", {
        dependsOn: { codigo: "experiencia_traumatica", value: "si" },
      }),
      q("ultima_visita_fecha", "¿Cuándo fue su última visita al dentista?", "date"),
      q("ultima_visita_razon", "Razón de la última consulta al dentista", "textarea"),
      q("sensibilidad_frio", "¿Le causa molestia en los dientes cuando come o bebe frío?"),
      q("sensibilidad_caliente", "¿Le causa molestia en los dientes cuando come o bebe caliente?"),
      q("sensibilidad_dulce", "¿Le causa molestia en los dientes cuando come dulce?"),
      q("sensibilidad_masticar", "¿Le causa molestia en los dientes al masticar?"),
    ],
  },

  habitos_orales: {
    title: "Hábitos orales",
    questions: [
      q("tiene_habito_oral", "¿Tiene algún hábito oral?"),
      q("chuparse_dedos", "Chuparse el pulgar o los dedos"),
      q("chuparse_labio", "Chuparse el labio"),
      q("morder_unas", "Morderse las uñas"),
      q("morder_objetos", "Morder objetos"),
      q("respirar_boca", "Respirar por la boca"),
      q("rechinar_dientes", "Rechinar los dientes"),
      q("habitos_orales_detalle", "Otros hábitos orales / observaciones", "textarea"),
    ],
  },

  habitos_dentales: {
    title: "Hábitos dentales",
    questions: [
      q("cepilla_solo", "¿Se cepilla los dientes solo?"),
      q("fluor_actual", "¿Toma actualmente pastillas o utiliza algún enjuague de flúor?"),
      q("usa_biberon", "¿Sigue tomando líquidos de biberón?"),
      q("cepillado_nocturno", "¿Realiza el cepillado dental después de la cena o biberón nocturno?"),
      q("hilo_dental", "¿Acostumbra pasar hilo dental entre sus dientes?"),
    ],
  },

  datos_informativos: {
    title: "Datos informativos y prevención",
    questions: [
      q("antecedentes_supernumerarios", "¿Sabe si en la familia existen antecedentes de dientes supernumerarios (dientes extra) o si faltan piezas?", "si_no_ns"),
      q("antecedentes_supernumerarios_detalle", "Detalle de dientes extra o piezas faltantes", "textarea", {
        dependsOn: { codigo: "antecedentes_supernumerarios", value: "si" },
      }),
      q("informado_selladores", "¿Se le ha informado de la prevención de caries con sellador de fosas y fisuras?"),
      q("conoce_fluorosis", "¿Sabe qué es la fluorosis dental y por qué se da?"),
    ],
  },

  medicamento_actual: {
    title: "Medicamento actual",
    questions: [
      q("tratamiento_medico_actual", "¿Se encuentra bajo tratamiento médico actualmente?", "si_no_ns"),
      q("tratamiento_medico_detalle", "Detalle del tratamiento médico actual", "textarea", {
        dependsOn: { codigo: "tratamiento_medico_actual", value: "si" },
      }),
      q("medicamento_frecuente", "¿Qué medicamento o vitamina toma con frecuencia?", "textarea"),
    ],
  },

  alergias: {
    title: "Alergias",
    questions: [
      q("tiene_alergias", "¿Tiene alergias?", "si_no_ns"),
      q("alergias_detalle", "Si respondió Sí, especifique las alergias", "textarea", {
        dependsOn: { codigo: "tiene_alergias", value: "si" },
      }),
      q("alergia_medicamento_alimento_anestesia", "¿Ha presentado alergia a algún medicamento, alimento o anestesia?", "si_no_ns"),
      q("alergia_medicamento_alimento_anestesia_detalle", "¿A cuál?", "textarea", {
        dependsOn: { codigo: "alergia_medicamento_alimento_anestesia", value: "si" },
      }),
    ],
  },

  hospitalizacion_accidentes: {
    title: "Hospitalización y accidentes",
    questions: [
      q("hospitalizado", "¿Ha estado hospitalizado?", "si_no_ns"),
      q("hospitalizacion_detalle", "¿Cuándo y por qué?", "textarea", {
        dependsOn: { codigo: "hospitalizado", value: "si" },
      }),
      q("accidente_cabeza", "¿Ha tenido algún accidente que involucre la cabeza?", "si_no_ns"),
      q("accidente_cabeza_detalle", "¿Cuándo y por qué?", "textarea", {
        dependsOn: { codigo: "accidente_cabeza", value: "si" },
      }),
      q("trauma_dental", "¿Ha tenido algún accidente donde hayan traumatizado los dientes de leche o permanentes?", "si_no_ns"),
      q("trauma_dental_detalle", "¿Cuándo y dónde?", "textarea", {
        dependsOn: { codigo: "trauma_dental", value: "si" },
      }),
    ],
  },

  antecedentes_familiares: {
    title: "Antecedentes de padecimientos en la familia",
    questions: [
      q("padecimiento_hereditario", "¿Existen antecedentes de padecimientos hereditarios en su familia, como retraso, parálisis, epilepsia, diabetes, problemas cardíacos, asma u otros?", "si_no_ns"),
      q("padecimiento_hereditario_detalle", "¿Cuál de ellos u otro no mencionado? Indique también el parentesco.", "textarea", {
        dependsOn: { codigo: "padecimiento_hereditario", value: "si" },
      }),
    ],
  },

  pep: {
    title: "Información PEP",
    questions: [
      q("pep", "¿El paciente es PEP o relacionado con una PEP?"),
      q("pep_tipo", "Seleccione la condición", "select", {
        dependsOn: { codigo: "pep", value: "si" },
        options: ["Paciente PEP", "Relacionado con PEP"],
      }),
      q("pep_detalle", "Nombre, relación, cargo público, país y observaciones", "textarea", {
        dependsOn: { codigo: "pep", value: "si" },
      }),
    ],
  },
};

export const ALL_QUESTIONS = Object.entries(EXPEDIENTE_SECTIONS).flatMap(
  ([seccion, config]) => config.questions.map((item, index) => ({
    ...item,
    seccion,
    orden: index + 1,
  }))
);
