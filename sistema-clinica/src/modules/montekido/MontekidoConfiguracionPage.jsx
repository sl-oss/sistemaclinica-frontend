import { useEffect, useMemo, useState } from "react";
import { supabase } from "../../supabaseClient";

const CATALOGOS_BASE_ORIGINAL = [
  { tipo: "relacion_familiar", titulo: "Relaciones familiares", descripcion: "Relaciones entre familiares y pacientes.", modo: "simple", valoresIniciales: ["Mamá", "Papá", "Abuela", "Abuelo", "Hermano/a", "Tío/a", "Primo/a", "Encargado/a", "Otro"] },
  { tipo: "genero", titulo: "Géneros", descripcion: "Opciones para pacientes, familiares y terapeutas.", modo: "simple", valoresIniciales: ["Masculino", "Femenino", "Otro"] },
  { tipo: "tipo_documento", titulo: "Tipos de documento", descripcion: "DUI, NIT, pasaporte, residencia, etc.", modo: "simple", valoresIniciales: ["DUI", "NIT", "Pasaporte", "Carnet de Residencia", "Documento Extranjero", "Otro"] },
  { tipo: "idioma", titulo: "Idiomas", descripcion: "Idiomas manejados por terapeutas.", modo: "simple", botonInicial: "Crear idiomas comunes", valoresIniciales: ["Español", "Inglés", "Francés", "Italiano", "Portugués", "Alemán", "Mandarín", "Japonés", "Coreano", "Lengua de señas"] },
  { tipo: "impuesto_pago_terapeuta", titulo: "Impuestos pago terapeuta", descripcion: "Impuestos que se suman o descuentan del pago.", modo: "impuesto", valoresIniciales: [
    { nombre: "ISR", codigo: "ISR", porcentaje: 10, operacion: "descuenta", descripcion: "Retención de renta." },
    { nombre: "IVA", codigo: "IVA", porcentaje: 13, operacion: "suma", descripcion: "IVA a pagar." },
  ] },
  { tipo: "tipo_plan", titulo: "Tipos de plan", descripcion: "Define cómo se usa el plan y cuándo se cobra.", modo: "tipo_plan", valoresIniciales: [
    { nombre: "Plan por sesiones", codigo: "sesiones", metadata: { modelo_limite: "sesiones", cantidad_limite: 10, intervalo_limite: null, ciclo_cobro: "renovacion", momento_cobro: "antes_de_usar", permite_prorroga: true, prorroga_requiere_autorizacion_owner: false } },
    { nombre: "Mensual 3 días por semana", codigo: "mensual_3_semana", metadata: { modelo_limite: "dias", cantidad_limite: 3, intervalo_limite: "semana", ciclo_cobro: "mensual", momento_cobro: "antes_de_usar", permite_prorroga: true, prorroga_requiere_autorizacion_owner: false } },
    { nombre: "Mensual 5 días por semana", codigo: "mensual_5_semana", metadata: { modelo_limite: "dias", cantidad_limite: 5, intervalo_limite: "semana", ciclo_cobro: "mensual", momento_cobro: "antes_de_usar", permite_prorroga: true, prorroga_requiere_autorizacion_owner: false } },
    { nombre: "Sesión individual", codigo: "individual", metadata: { modelo_limite: "sin_saldo", cantidad_limite: null, intervalo_limite: null, ciclo_cobro: "evento", momento_cobro: "al_asistir", permite_prorroga: false, prorroga_requiere_autorizacion_owner: false } },
  ] },
  { tipo: "forma_pago_terapeuta", titulo: "Forma pago terapeuta", descripcion: "Cómo se calcula el pago de terapeutas.", modo: "simple", valoresIniciales: [
    { nombre: "Por sesión de cada paciente", codigo: "por_sesion_paciente" },
    { nombre: "Mensual por grupo / período", codigo: "mensual_grupo" },
    { nombre: "No aplica", codigo: "no_aplica" },
  ] },
  { tipo: "tipo_contratacion", titulo: "Tipos de contratación", descripcion: "Clasificación laboral/fiscal.", modo: "simple", valoresIniciales: ["Empleada", "Sujeto Excluido", "Contribuyente"] },
  { tipo: "estado_sesion", titulo: "Estados de sesión", descripcion: "Cerebro de agenda: cobro, consumo, asistencia y prórrogas.", modo: "estado_sesion", botonInicial: "Crear estados estándar", valoresIniciales: [
    { nombre: "Borrador", codigo: "borrador", color: "#3b82f6", descripcion: "Estado inicial generado por el sistema.", metadata: { cobra_sesion: false, consume_sesion: false, cuenta_asistencia: false, prorrogable: false, genera_reposicion: false, requiere_autorizacion: false, bloquear_cambios: false, requiere_comentario: false } },
    { nombre: "Confirmada", codigo: "confirmada", color: "#06b6d4", descripcion: "Paciente confirmó que llegará.", metadata: { cobra_sesion: false, consume_sesion: false, cuenta_asistencia: false, prorrogable: false, genera_reposicion: false, requiere_autorizacion: false, bloquear_cambios: false, requiere_comentario: false } },
    { nombre: "Realizada", codigo: "realizada", color: "#22c55e", descripcion: "Paciente llegó y recibió terapia.", metadata: { cobra_sesion: true, consume_sesion: true, cuenta_asistencia: true, prorrogable: false, genera_reposicion: false, requiere_autorizacion: false, bloquear_cambios: false, requiere_comentario: false } },
    { nombre: "Ausente justificada", codigo: "ausente_justificada", color: "#f59e0b", descripcion: "Avisó con causa justificada.", metadata: { cobra_sesion: false, consume_sesion: false, cuenta_asistencia: false, prorrogable: true, genera_reposicion: true, requiere_autorizacion: false, bloquear_cambios: false, requiere_comentario: true } },
    { nombre: "Ausente sin justificar", codigo: "ausente_sin_justificar", color: "#ef4444", descripcion: "Confirmó o no avisó y no llegó.", metadata: { cobra_sesion: true, consume_sesion: true, cuenta_asistencia: false, prorrogable: false, genera_reposicion: false, requiere_autorizacion: false, bloquear_cambios: false, requiere_comentario: false } },
    { nombre: "Prórroga autorizada", codigo: "prorroga_autorizada", color: "#a855f7", descripcion: "Excepción autorizada por owner.", metadata: { cobra_sesion: false, consume_sesion: false, cuenta_asistencia: false, prorrogable: true, genera_reposicion: true, requiere_autorizacion: true, bloquear_cambios: false, requiere_comentario: true } },
    { nombre: "Plan no renovado", codigo: "plan_no_renovado", color: "#64748b", descripcion: "Bloquea agenda hasta renovación/cobro.", metadata: { cobra_sesion: false, consume_sesion: false, cuenta_asistencia: false, prorrogable: false, genera_reposicion: false, requiere_autorizacion: false, bloquear_cambios: true, requiere_comentario: false } },
  ] },
  { tipo: "condicion_paciente", titulo: "Condiciones de paciente", descripcion: "Condiciones, diagnósticos o notas frecuentes.", modo: "simple", valoresIniciales: [] },
];

const CATALOGOS_CSV_INICIALES = {
  "condicion_paciente": [
    {
      "nombre": "Fisica",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "ninguna",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    }
  ],
  "estado_sesion": [
    {
      "nombre": "Borrador",
      "codigo": "borrador",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Estado inicial generado por el sistema.",
      "metadata": {
        "prorrogable": false,
        "cobra_sesion": false,
        "consume_sesion": false,
        "bloquear_cambios": false,
        "cuenta_asistencia": false,
        "genera_reposicion": false,
        "requiere_comentario": false,
        "requiere_autorizacion": false
      },
      "color": "#3b82f6",
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Confirmada",
      "codigo": "confirmada",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Paciente confirmó que llegará.",
      "metadata": {
        "prorrogable": false,
        "cobra_sesion": false,
        "consume_sesion": false,
        "bloquear_cambios": false,
        "cuenta_asistencia": false,
        "genera_reposicion": false,
        "requiere_comentario": false,
        "requiere_autorizacion": false
      },
      "color": "#06b6d4",
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Realizada",
      "codigo": "realizada",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Paciente llegó y recibió terapia.",
      "metadata": {
        "prorrogable": false,
        "cobra_sesion": true,
        "consume_sesion": true,
        "bloquear_cambios": true,
        "cuenta_asistencia": true,
        "genera_reposicion": false,
        "requiere_comentario": false,
        "requiere_autorizacion": false
      },
      "color": "#22c55e",
      "orden": 3,
      "activo": true
    },
    {
      "nombre": "Ausente justificada",
      "codigo": "ausente_justificada",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Avisó con causa justificada.",
      "metadata": {
        "prorrogable": true,
        "cobra_sesion": false,
        "consume_sesion": false,
        "bloquear_cambios": true,
        "cuenta_asistencia": false,
        "genera_reposicion": true,
        "requiere_comentario": true,
        "requiere_autorizacion": false
      },
      "color": "#f59e0b",
      "orden": 4,
      "activo": true
    },
    {
      "nombre": "Ausente sin justificar",
      "codigo": "ausente_sin_justificar",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Confirmó o no avisó y no llegó.",
      "metadata": {
        "prorrogable": false,
        "cobra_sesion": true,
        "consume_sesion": true,
        "bloquear_cambios": true,
        "cuenta_asistencia": false,
        "genera_reposicion": false,
        "requiere_comentario": false,
        "requiere_autorizacion": false
      },
      "color": "#ef4444",
      "orden": 5,
      "activo": true
    },
    {
      "nombre": "Prórroga autorizada",
      "codigo": "prorroga_autorizada",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Excepción autorizada por owner.",
      "metadata": {
        "prorrogable": true,
        "cobra_sesion": false,
        "consume_sesion": false,
        "bloquear_cambios": true,
        "cuenta_asistencia": false,
        "genera_reposicion": true,
        "requiere_comentario": true,
        "requiere_autorizacion": true
      },
      "color": "#a855f7",
      "orden": 6,
      "activo": true
    },
    {
      "nombre": "Plan no renovado",
      "codigo": "plan_no_renovado",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Bloquea agenda hasta renovación/cobro.",
      "metadata": {
        "prorrogable": false,
        "cobra_sesion": false,
        "consume_sesion": false,
        "bloquear_cambios": false,
        "cuenta_asistencia": false,
        "genera_reposicion": false,
        "requiere_comentario": false,
        "requiere_autorizacion": false
      },
      "color": "#64748b",
      "orden": 7,
      "activo": true
    }
  ],
  "forma_pago_terapeuta": [
    {
      "nombre": "Por sesión consumida",
      "codigo": "sesion_consumida",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago cuando la sesión queda consumida.",
      "metadata": {
        "evento": "sesion_consumida",
        "genera_por": "sesion",
        "periodicidad": "por_evento",
        "requiere_sesion_consumida": true
      },
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Por plan semanal completado",
      "codigo": "plan_semanal_completado",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago cuando se completa el periodo semanal del plan del paciente.",
      "metadata": {
        "evento": "periodo_plan_completado",
        "genera_por": "plan",
        "periodicidad": "semanal"
      },
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Por plan quincenal completado",
      "codigo": "plan_quincenal_completado",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago cuando se completa el periodo quincenal del plan del paciente.",
      "metadata": {
        "evento": "periodo_plan_completado",
        "genera_por": "plan",
        "periodicidad": "quincenal"
      },
      "color": null,
      "orden": 3,
      "activo": true
    },
    {
      "nombre": "Por plan mensual completado",
      "codigo": "plan_mensual_completado",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago cuando se completa el periodo mensual del plan del paciente.",
      "metadata": {
        "evento": "periodo_plan_completado",
        "genera_por": "plan",
        "periodicidad": "mensual"
      },
      "color": null,
      "orden": 4,
      "activo": true
    },
    {
      "nombre": "Pago semanal fijo",
      "codigo": "fijo_semanal",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago fijo por rango semanal calendario.",
      "metadata": {
        "evento": "periodo_calendario",
        "genera_por": "calendario",
        "periodicidad": "semanal"
      },
      "color": null,
      "orden": 5,
      "activo": true
    },
    {
      "nombre": "Pago quincenal fijo",
      "codigo": "fijo_quincenal",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago fijo por quincena calendario.",
      "metadata": {
        "evento": "periodo_calendario",
        "rangos": [
          "01-15",
          "16-fin"
        ],
        "genera_por": "calendario",
        "periodicidad": "quincenal"
      },
      "color": null,
      "orden": 6,
      "activo": true
    },
    {
      "nombre": "Pago mensual fijo",
      "codigo": "fijo_mensual",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago fijo del día 01 al último día del mes.",
      "metadata": {
        "evento": "periodo_calendario",
        "dia_fin": "ultimo",
        "dia_inicio": 1,
        "genera_por": "calendario",
        "periodicidad": "mensual"
      },
      "color": null,
      "orden": 7,
      "activo": true
    },
    {
      "nombre": "No aplica",
      "codigo": "no_aplica",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "No genera pago automático al terapeuta.",
      "metadata": {
        "evento": "no_aplica",
        "genera_por": "ninguno",
        "periodicidad": "manual"
      },
      "color": null,
      "orden": 8,
      "activo": true
    },
    {
      "nombre": "Por pago del paciente",
      "codigo": "pago_paciente_aplicado",
      "porcentaje": null,
      "operacion": null,
      "descripcion": "Genera pago al terapeuta cuando el paciente paga o abona.",
      "metadata": {
        "evento": "pago_paciente_aplicado",
        "genera_por": "pago",
        "periodicidad": "por_evento"
      },
      "color": null,
      "orden": 10,
      "activo": true
    }
  ],
  "genero": [
    {
      "nombre": "Masculino",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Femenino",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Otro",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 3,
      "activo": true
    }
  ],
  "idioma": [
    {
      "nombre": "Español",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Inglés",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Francés",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 3,
      "activo": true
    },
    {
      "nombre": "Italiano",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 4,
      "activo": true
    },
    {
      "nombre": "Portugués",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 5,
      "activo": true
    },
    {
      "nombre": "Alemán",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 6,
      "activo": true
    },
    {
      "nombre": "Mandarín",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 7,
      "activo": true
    },
    {
      "nombre": "Japonés",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 8,
      "activo": true
    },
    {
      "nombre": "Coreano",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 9,
      "activo": true
    },
    {
      "nombre": "Lengua de señas",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 10,
      "activo": true
    }
  ],
  "impuesto_pago_terapeuta": [
    {
      "nombre": "ISR",
      "codigo": "ISR",
      "porcentaje": 10,
      "operacion": "descuenta",
      "descripcion": "Retención de renta.",
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "IVA",
      "codigo": "IVA",
      "porcentaje": 13,
      "operacion": "suma",
      "descripcion": "IVA a pagar.",
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    }
  ],
  "relacion_familiar": [
    {
      "nombre": "Mamá",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Papá",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Abuela",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 3,
      "activo": true
    },
    {
      "nombre": "Abuelo",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 4,
      "activo": true
    },
    {
      "nombre": "Hermano/a",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 5,
      "activo": true
    },
    {
      "nombre": "Tío/a",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 6,
      "activo": true
    },
    {
      "nombre": "Primo/a",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 7,
      "activo": true
    },
    {
      "nombre": "Encargado/a",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 8,
      "activo": true
    },
    {
      "nombre": "Otro",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 9,
      "activo": true
    }
  ],
  "tipo_contratacion": [
    {
      "nombre": "Empleada",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Sujeto Excluido",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Contribuyente",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 3,
      "activo": true
    }
  ],
  "tipo_documento": [
    {
      "nombre": "DUI",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "NIT",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Pasaporte",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 3,
      "activo": true
    },
    {
      "nombre": "Carnet de Residencia",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 4,
      "activo": true
    },
    {
      "nombre": "Documento Extranjero",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 5,
      "activo": true
    },
    {
      "nombre": "Otro",
      "codigo": null,
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {},
      "color": null,
      "orden": 6,
      "activo": true
    }
  ],
  "tipo_plan": [
    {
      "nombre": "Plan por sesiones",
      "codigo": "sesiones",
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {
        "ciclo_cobro": "renovacion",
        "modelo_limite": "sesiones",
        "momento_cobro": "antes_de_usar",
        "cantidad_limite": 4,
        "intervalo_limite": null,
        "permite_prorroga": true,
        "prorroga_requiere_autorizacion_owner": false
      },
      "color": null,
      "orden": 1,
      "activo": true
    },
    {
      "nombre": "Mensual 3 días por semana",
      "codigo": "mensual_3_semana",
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {
        "ciclo_cobro": "mensual",
        "modelo_limite": "dias",
        "momento_cobro": "antes_de_usar",
        "cantidad_limite": 3,
        "intervalo_limite": "semana",
        "permite_prorroga": false,
        "prorroga_requiere_autorizacion_owner": true
      },
      "color": null,
      "orden": 2,
      "activo": true
    },
    {
      "nombre": "Mensual 5 días por semana",
      "codigo": "mensual_5_semana",
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {
        "ciclo_cobro": "mensual",
        "modelo_limite": "dias",
        "momento_cobro": "antes_de_usar",
        "cantidad_limite": 5,
        "intervalo_limite": "semana",
        "permite_prorroga": false,
        "prorroga_requiere_autorizacion_owner": true
      },
      "color": null,
      "orden": 3,
      "activo": true
    },
    {
      "nombre": "Sesión individual",
      "codigo": "individual",
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {
        "ciclo_cobro": "evento",
        "modelo_limite": "sin_saldo",
        "momento_cobro": "al_asistir",
        "cantidad_limite": null,
        "intervalo_limite": null,
        "permite_prorroga": true,
        "prorroga_requiere_autorizacion_owner": false
      },
      "color": null,
      "orden": 4,
      "activo": true
    },
    {
      "nombre": "Quincenal 5/5",
      "codigo": "Quincenal 5/5",
      "porcentaje": null,
      "operacion": null,
      "descripcion": null,
      "metadata": {
        "acumulable": false,
        "ciclo_cobro": "quincenal",
        "modelo_limite": "dias",
        "momento_cobro": "antes_de_usar",
        "cantidad_limite": 5,
        "intervalo_limite": "quincena",
        "permite_prorroga": false,
        "prorroga_requiere_autorizacion_owner": true
      },
      "color": null,
      "orden": 5,
      "activo": true
    }
  ]
};

const CATALOGOS_TITULOS_FALLBACK = {
  condicion_paciente: { titulo: "Condiciones de paciente", descripcion: "Condiciones, diagnósticos o notas frecuentes.", modo: "simple" },
  estado_sesion: { titulo: "Estados de sesión", descripcion: "Estados usados por agenda, asistencias, cobros y reposiciones.", modo: "estado_sesion" },
  forma_pago_terapeuta: { titulo: "Forma pago terapeuta", descripcion: "Define cuándo se genera el pago a terapeutas.", modo: "simple" },
  genero: { titulo: "Géneros", descripcion: "Opciones para pacientes, familiares y terapeutas.", modo: "simple" },
  idioma: { titulo: "Idiomas", descripcion: "Idiomas manejados por terapeutas.", modo: "simple", botonInicial: "Crear idiomas comunes" },
  impuesto_pago_terapeuta: { titulo: "Impuestos pago terapeuta", descripcion: "Impuestos que se suman o descuentan del pago.", modo: "impuesto" },
  relacion_familiar: { titulo: "Relaciones familiares", descripcion: "Relaciones entre familiares y pacientes.", modo: "simple" },
  tipo_contratacion: { titulo: "Tipos de contratación", descripcion: "Tipos fiscales o laborales del terapeuta.", modo: "simple" },
  tipo_documento: { titulo: "Tipos de documento", descripcion: "DUI, NIT, pasaporte, residencia, etc.", modo: "simple" },
  tipo_plan: { titulo: "Tipos de plan", descripcion: "Define cómo se usa el plan y cuándo se cobra.", modo: "tipo_plan" },
};

const CATALOGOS_BASE = [
  ...CATALOGOS_BASE_ORIGINAL.map((catalogo) => ({
    ...catalogo,
    valoresIniciales: CATALOGOS_CSV_INICIALES[catalogo.tipo] || catalogo.valoresIniciales || [],
  })),
  ...Object.entries(CATALOGOS_CSV_INICIALES)
    .filter(([tipo]) => !CATALOGOS_BASE_ORIGINAL.some((catalogo) => catalogo.tipo === tipo))
    .map(([tipo, valoresIniciales]) => ({
      tipo,
      titulo: CATALOGOS_TITULOS_FALLBACK[tipo]?.titulo || tipo,
      descripcion: CATALOGOS_TITULOS_FALLBACK[tipo]?.descripcion || "Catálogo configurable.",
      modo: CATALOGOS_TITULOS_FALLBACK[tipo]?.modo || "simple",
      botonInicial: CATALOGOS_TITULOS_FALLBACK[tipo]?.botonInicial,
      valoresIniciales,
    })),
];


const OPERACIONES = [
  { id: "descuenta", label: "Descuenta del pago" },
  { id: "suma", label: "Suma al pago" },
  { id: "informativo", label: "Informativo" },
];

function getEmpresaId() {
  const empresa = JSON.parse(localStorage.getItem("empresa") || "null");
  return empresa?.id || null;
}

function getRolLocal() {
  const keys = ["empresa_usuario", "empresaUsuario", "usuario_empresa", "usuarioEmpresa", "perfil_empresa", "perfilEmpresa"];
  for (const key of keys) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "null");
      if (value?.rol) return value.rol;
      if (value?.role) return value.role;
    } catch {}
  }

  return localStorage.getItem("rol") || localStorage.getItem("role") || "";
}

function puedeModificarOwnerProrrogaDesdeRol(rol) {
  const r = String(rol || "").toLowerCase();
  return ["owner", "super_owner", "superowner", "super admin", "super_admin"].includes(r);
}

function safeJson(value) {
  if (!value) return {};
  if (typeof value === "object") return value;
  try { return JSON.parse(value); } catch { return {}; }
}

function normalizarInicial(item, tipo, index, ordenBase, empresaId) {
  if (typeof item === "string") {
    return { empresa_id: empresaId, tipo, nombre: item, orden: ordenBase + index + 1, activo: true, metadata: {} };
  }

  return {
    empresa_id: empresaId,
    tipo,
    nombre: item.nombre,
    codigo: item.codigo || null,
    porcentaje: item.porcentaje ?? null,
    operacion: item.operacion || null,
    descripcion: item.descripcion || null,
    color: item.color || null,
    metadata: item.metadata || {},
    orden: Number(item.orden || ordenBase + index + 1),
    activo: item.activo !== false,
  };
}

function getCatalogosPendientesIniciales(catalogosActuales, empresaId) {
  const actualesKeys = new Set(
    (catalogosActuales || []).map((item) =>
      `${item.tipo}::${String(item.codigo || item.nombre || "").trim().toLowerCase()}`
    )
  );

  return CATALOGOS_BASE.flatMap((catalogo) =>
    (catalogo.valoresIniciales || [])
      .filter((item) => {
        const nombre = typeof item === "string" ? item : item.nombre;
        const codigo = typeof item === "string" ? "" : item.codigo || "";
        const key = `${catalogo.tipo}::${String(codigo || nombre || "").trim().toLowerCase()}`;
        return !actualesKeys.has(key);
      })
      .map((item, index) => normalizarInicial(item, catalogo.tipo, index, 0, empresaId))
  );
}

function getOperacionLabel(value) {
  return OPERACIONES.find((x) => x.id === value)?.label || "Sin operación";
}

function getModeloLimiteLabel(value) {
  return {
    sesiones: "Por sesiones",
    dias: "Por días",
    sin_saldo: "Evento único",
  }[value] || value || "-";
}

function getIntervaloLimiteLabel(value) {
  return {
    semana: "Semana",
    quincena: "Quincena",
    mes: "Mes",
  }[value] || value || "-";
}

function getCicloCobroValue(metadata = {}) {
  if (metadata.ciclo_cobro) return metadata.ciclo_cobro;

  const modelo = metadata.modelo_limite || "sesiones";
  if (modelo === "sin_saldo") return "evento";
  if (modelo === "dias") return "mensual";
  return "renovacion";
}

function getCicloCobroLabel(value) {
  return {
    evento: "Por evento",
    semanal: "Semanal",
    quincenal: "Quincenal",
    mensual: "Mensual",
    renovacion: "Al renovar",
  }[value] || value || "-";
}

function getMomentoCobroValue(metadata = {}) {
  if (metadata.momento_cobro) return metadata.momento_cobro;

  if (metadata.modelo_facturacion === "adelantado") return "antes_de_usar";
  if (metadata.modelo_facturacion === "al_asistir") return "al_asistir";
  if (metadata.modelo_facturacion === "al_consumir_saldo") return "al_renovar";

  return "antes_de_usar";
}

function getMomentoCobroLabel(value) {
  return {
    antes_de_usar: "Antes de usar",
    al_asistir: "Al asistir",
    al_renovar: "Al renovar",
  }[value] || value || "-";
}

export default function MontekidoConfiguracionPage({ usuarioActual = null, user = null, rolUsuario = null, empresaUsuario = null, esOwnerOverride = null } = {}) {
  const empresaId = getEmpresaId();
  const rolEfectivo = rolUsuario || empresaUsuario?.rol || usuarioActual?.rol || user?.rol || getRolLocal();
  const puedeModificarOwnerProrroga = esOwnerOverride === true || puedeModificarOwnerProrrogaDesdeRol(rolEfectivo);

  const [catalogos, setCatalogos] = useState([]);
  const [tipoActivo, setTipoActivo] = useState("estado_sesion");
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [mensaje, setMensaje] = useState("");
  const [modal, setModal] = useState(null);
  const [modalOperacion, setModalOperacion] = useState(false);

  const catalogoActivo = useMemo(
    () => CATALOGOS_BASE.find((x) => x.tipo === tipoActivo) || CATALOGOS_BASE[0],
    [tipoActivo]
  );

  const cargarCatalogos = async () => {
    if (!empresaId) return;
    setCargando(true);
    setMensaje("");

    const { data, error } = await supabase
      .schema("erp_montekido")
      .from("catalogos")
      .select("*")
      .eq("empresa_id", empresaId)
      .order("tipo", { ascending: true })
      .order("orden", { ascending: true });

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron cargar catálogos.");
      setCatalogos([]);
      setCargando(false);
      return;
    }

    const actuales = data || [];
    const pendientesIniciales = getCatalogosPendientesIniciales(actuales, empresaId);

    if (pendientesIniciales.length) {
      const { error: inicialesError } = await supabase
        .schema("erp_montekido")
        .from("catalogos")
        .insert(pendientesIniciales);

      if (inicialesError) {
        console.error(inicialesError);
        setMensaje(inicialesError.message || "No se pudieron crear todos los valores iniciales.");
        setCatalogos(actuales);
      } else {
        const { data: dataActualizada, error: recargaError } = await supabase
          .schema("erp_montekido")
          .from("catalogos")
          .select("*")
          .eq("empresa_id", empresaId)
          .order("tipo", { ascending: true })
          .order("orden", { ascending: true });

        if (recargaError) {
          console.error(recargaError);
          setCatalogos(actuales);
        } else {
          setCatalogos(dataActualizada || []);
        }
      }
    } else {
      setCatalogos(actuales);
    }

    setCargando(false);
  };

  useEffect(() => {
    cargarCatalogos();
  }, []);

  const registros = useMemo(() => {
    const q = busqueda.trim().toLowerCase();

    return catalogos
      .filter((x) => x.tipo === tipoActivo)
      .filter((x) => !q || [x.nombre, x.codigo, x.descripcion, x.operacion, x.porcentaje].join(" ").toLowerCase().includes(q))
      .sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0));
  }, [catalogos, tipoActivo, busqueda]);

  const abrirNuevo = () => {
    setModal({
      id: null,
      nombre: "",
      codigo: "",
      porcentaje: "",
      operacion: catalogoActivo.modo === "impuesto" ? "descuenta" : "",
      descripcion: "",
      color: catalogoActivo.modo === "estado_sesion" ? "#3b82f6" : "",
      orden: registros.length + 1,
      activo: true,
      metadata:
        catalogoActivo.modo === "estado_sesion"
          ? { cobra_sesion: false, consume_sesion: false, cuenta_asistencia: false, prorrogable: false, genera_reposicion: false, requiere_autorizacion: false, bloquear_cambios: false, requiere_comentario: false }
          : catalogoActivo.modo === "tipo_plan"
            ? { permite_prorroga: false, acumulable: false, prorroga_requiere_autorizacion_owner: false }
            : {},
    });
  };

  const crearIniciales = async () => {
    if (!empresaId) return;

    const actuales = catalogos
      .filter((x) => x.tipo === tipoActivo)
      .map((x) => x.nombre?.trim().toLowerCase());

    const pendientes = catalogoActivo.valoresIniciales
      .filter((item) => {
        const nombre = typeof item === "string" ? item : item.nombre;
        return !actuales.includes(String(nombre).toLowerCase());
      })
      .map((item, index) => normalizarInicial(item, tipoActivo, index, registros.length, empresaId));

    if (!pendientes.length) {
      setMensaje("Este catálogo ya tiene sus valores iniciales.");
      return;
    }

    setGuardando(true);
    const { error } = await supabase.schema("erp_montekido").from("catalogos").insert(pendientes);
    setGuardando(false);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudieron crear los valores iniciales.");
      return;
    }

    cargarCatalogos();
  };

  const guardarCatalogo = async (payload) => {
    const nombre = String(payload.nombre || "").trim();
    if (!nombre) {
      setMensaje("El nombre es obligatorio.");
      return;
    }

    if (tipoActivo === "tipo_plan") {
      const metaValidacion = safeJson(payload.metadata);
      const permite = Boolean(metaValidacion.permite_prorroga);
      const owner = Boolean(metaValidacion.prorroga_requiere_autorizacion_owner);

      if (permite === owner) {
        setMensaje("En tipos de plan debés elegir una sola regla de prórroga: Permite prórroga/reposición o Owner autoriza prórroga.");
        return;
      }

      if (owner && !puedeModificarOwnerProrroga) {
        setMensaje("Solo owner o super owner puede activar 'Owner autoriza prórroga'.");
        return;
      }
    }

    setGuardando(true);
    setMensaje("");

    const base = {
      nombre,
      codigo: payload.codigo?.trim() || null,
      porcentaje: payload.porcentaje === "" || payload.porcentaje === null || payload.porcentaje === undefined ? null : Number(payload.porcentaje),
      operacion: payload.operacion || null,
      descripcion: payload.descripcion?.trim() || null,
      color: payload.color?.trim() || null,
      orden: Number(payload.orden || registros.length + 1),
      activo: payload.activo !== false,
      metadata: safeJson(payload.metadata),
    };

    let error;

    if (payload.id) {
      ({ error } = await supabase
        .schema("erp_montekido")
        .from("catalogos")
        .update(base)
        .eq("id", payload.id)
        .eq("empresa_id", empresaId));
    } else {
      ({ error } = await supabase
        .schema("erp_montekido")
        .from("catalogos")
        .insert({ empresa_id: empresaId, tipo: tipoActivo, ...base, activo: true }));
    }

    setGuardando(false);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo guardar.");
      return;
    }

    setModal(null);
    cargarCatalogos();
  };

  const cambiarEstado = async (item) => {
    const { error } = await supabase
      .schema("erp_montekido")
      .from("catalogos")
      .update({ activo: !item.activo })
      .eq("id", item.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo cambiar estado.");
      return;
    }

    cargarCatalogos();
  };

  const eliminarCatalogo = async (item) => {
    if (!window.confirm(`¿Eliminar "${item.nombre}"?`)) return;

    const { error } = await supabase
      .schema("erp_montekido")
      .from("catalogos")
      .delete()
      .eq("id", item.id)
      .eq("empresa_id", empresaId);

    if (error) {
      console.error(error);
      setMensaje(error.message || "No se pudo eliminar.");
      return;
    }

    cargarCatalogos();
  };

  return (
    <>
      <div className="space-y-3">
        <section className="rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Montekido</p>
              <h1 className="text-2xl font-black">Configuración</h1>
              <p className="text-sm font-semibold text-slate-500">Catálogos y reglas para agenda, planes, cobros y terapeutas.</p>
            </div>

            <button type="button" onClick={abrirNuevo} className="h-9 rounded-xl bg-slate-950 px-4 text-xs font-black text-white">
              + Nuevo valor
            </button>
          </div>

          <div className="mt-4 overflow-x-auto border-b border-slate-200">
            <div className="flex min-w-max gap-5 px-1">
              {CATALOGOS_BASE.map((item) => {
                const activo = tipoActivo === item.tipo;
                return (
                  <button
                    key={item.tipo}
                    type="button"
                    onClick={() => { setTipoActivo(item.tipo); setBusqueda(""); setMensaje(""); }}
                    className={`relative h-9 whitespace-nowrap text-sm font-black ${activo ? "text-slate-950" : "text-slate-500 hover:text-slate-900"}`}
                  >
                    {item.titulo}
                    {activo && <span className="absolute bottom-0 left-0 h-[3px] w-full rounded-full bg-cyan-500" />}
                  </button>
                );
              })}
            </div>
          </div>

          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar en este catálogo..."
            className="mt-3 h-9 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500"
          />

          {mensaje && <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800">{mensaje}</div>}
        </section>

        <section className="grid gap-3 lg:grid-cols-[310px_1fr]">
          <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Catálogo activo</p>
            <h2 className="mt-1 text-xl font-black">{catalogoActivo.titulo}</h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">{catalogoActivo.descripcion}</p>

            <button
              type="button"
              disabled={guardando || !catalogoActivo.valoresIniciales.length}
              onClick={crearIniciales}
              className="mt-4 h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-700 hover:bg-slate-100 disabled:opacity-40"
            >
              {catalogoActivo.botonInicial || "Crear valores iniciales"}
            </button>

            {catalogoActivo.modo === "estado_sesion" && (
              <div className="mt-4 rounded-2xl border border-cyan-200 bg-cyan-50 p-3 text-xs font-bold text-cyan-800">
                Aquí se define si la sesión cobra, consume, prorroga o bloquea renovación.
              </div>
            )}
          </aside>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {cargando ? (
              <div className="p-8 text-center text-sm font-black text-slate-500">Cargando...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-950 text-white">
                      <th className="px-4 py-3 text-left text-xs font-black">Nombre</th>
                      <th className="px-4 py-3 text-left text-xs font-black">Código</th>
                      {(catalogoActivo.modo === "estado_sesion") && <th className="px-4 py-3 text-left text-xs font-black">Color</th>}
                      {(catalogoActivo.modo === "impuesto") && <th className="px-4 py-3 text-left text-xs font-black">Porcentaje</th>}
                      {(catalogoActivo.modo === "impuesto") && <th className="px-4 py-3 text-left text-xs font-black">Operación</th>}
                      <th className="px-4 py-3 text-left text-xs font-black">Reglas</th>
                      <th className="px-4 py-3 text-left text-xs font-black">Estado</th>
                      <th className="px-4 py-3 text-right text-xs font-black">Acción</th>
                    </tr>
                  </thead>

                  <tbody>
                    {registros.map((item) => {
                      const meta = safeJson(item.metadata);
                      return (
                        <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-black text-slate-900">{item.nombre}</p>
                            <p className="max-w-md truncate text-xs font-semibold text-slate-500">{item.descripcion || "-"}</p>
                          </td>
                          <td className="px-4 py-3 font-bold text-slate-700">{item.codigo || "-"}</td>
                          {catalogoActivo.modo === "estado_sesion" && (
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className="h-6 w-6 rounded-lg border border-slate-200" style={{ backgroundColor: item.color || "#3b82f6" }} />
                                <span className="text-xs font-black">{item.color || "#3b82f6"}</span>
                              </div>
                            </td>
                          )}
                          {catalogoActivo.modo === "impuesto" && <td className="px-4 py-3 font-bold">{item.porcentaje ?? "-"}%</td>}
                          {catalogoActivo.modo === "impuesto" && <td className="px-4 py-3 font-bold">{getOperacionLabel(item.operacion)}</td>}
                          <td className="px-4 py-3">
                            <ResumenReglas modo={catalogoActivo.modo} metadata={meta} />
                          </td>
                          <td className="px-4 py-3">
                            <button type="button" onClick={() => cambiarEstado(item)} className={`rounded-full px-2 py-1 text-[11px] font-black ${item.activo ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                              {item.activo ? "Activo" : "Inactivo"}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              <MiniButton onClick={() => setModal({ ...item, metadata: safeJson(item.metadata) })}>Editar</MiniButton>
                              <MiniButton danger onClick={() => eliminarCatalogo(item)}>Eliminar</MiniButton>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {registros.length === 0 && (
                      <tr><td colSpan={8} className="px-4 py-10 text-center text-sm font-black text-slate-400">No hay valores en este catálogo.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>

      {modal && (
        <CatalogoModal
          catalogoActivo={catalogoActivo}
          item={modal}
          setItem={setModal}
          guardando={guardando}
          puedeModificarOwnerProrroga={puedeModificarOwnerProrroga}
          onClose={() => setModal(null)}
          onSave={() => guardarCatalogo(modal)}
          modalOperacion={modalOperacion}
          setModalOperacion={setModalOperacion}
        />
      )}
    </>
  );
}

function ResumenReglas({ modo, metadata }) {
  if (modo === "estado_sesion") {
    const items = [
      metadata.cobra_sesion && "Cobra",
      metadata.consume_sesion && "Consume",
      metadata.cuenta_asistencia && "Asistencia",
      metadata.prorrogable && "Prorroga",
      metadata.genera_reposicion && "Reposición",
      metadata.requiere_autorizacion && "Autorización",
      metadata.bloquear_cambios && "Bloquea cambio",
    ].filter(Boolean);

    return <Badges items={items} empty="Sin reglas" />;
  }

  if (modo === "tipo_plan") {
    const modelo = metadata.modelo_limite || "sesiones";
    const items = [
      getModeloLimiteLabel(modelo),
      modelo === "sesiones" && metadata.cantidad_limite && `${metadata.cantidad_limite} sesiones`,
      modelo === "dias" && metadata.cantidad_limite && `${metadata.cantidad_limite} días`,
      modelo === "dias" && metadata.intervalo_limite && `por ${getIntervaloLimiteLabel(metadata.intervalo_limite).toLowerCase()}`,
      `Ciclo: ${getCicloCobroLabel(getCicloCobroValue(metadata))}`,
      `Cobro: ${getMomentoCobroLabel(getMomentoCobroValue(metadata))}`,
      metadata.permite_prorroga && "Prórroga",
      metadata.prorroga_requiere_autorizacion_owner && "Owner autoriza",
    ].filter(Boolean);

    return <Badges items={items} empty="Sin reglas" />;
  }

  return <span className="text-xs font-bold text-slate-400">-</span>;
}

function Badges({ items, empty }) {
  if (!items.length) return <span className="text-xs font-bold text-slate-400">{empty}</span>;
  return (
    <div className="flex max-w-sm flex-wrap gap-1">
      {items.map((item) => <span key={item} className="rounded-full bg-cyan-50 px-2 py-1 text-[11px] font-black text-cyan-700">{item}</span>)}
    </div>
  );
}

function CatalogoModal({ catalogoActivo, item, setItem, guardando, puedeModificarOwnerProrroga = false, onClose, onSave, modalOperacion, setModalOperacion }) {
  const setCampo = (campo, value) => setItem((prev) => ({ ...prev, [campo]: value }));
  const metadata = safeJson(item.metadata);
  const setMetadata = (campo, value) => setItem((prev) => ({ ...prev, metadata: { ...safeJson(prev.metadata), [campo]: value } }));

  return (
    <>
      <div className="fixed inset-0 z-[9999] flex items-start justify-center overflow-y-auto bg-slate-950/50 px-2 py-3 backdrop-blur-sm sm:items-center sm:px-4">
        <div className="my-auto flex max-h-[calc(100vh-24px)] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:rounded-[1.5rem]">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">{catalogoActivo.titulo}</p>
              <h2 className="text-xl font-black text-slate-950">{item.id ? "Editar valor" : "Nuevo valor"}</h2>
            </div>
            <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">Cerrar</button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-3 sm:p-5">
            <div className="grid gap-3 md:grid-cols-2 md:gap-5">
              <InputLinea label="Nombre" value={item.nombre} onChange={(v) => setCampo("nombre", v)} placeholder="Nombre" />
              <InputLinea label="Orden" type="number" value={item.orden} onChange={(v) => setCampo("orden", v)} placeholder="1" />
              <InputLinea label="Código técnico" value={item.codigo} onChange={(v) => setCampo("codigo", v)} placeholder="codigo_tecnico" />

              {catalogoActivo.modo === "estado_sesion" && (
                <ColorPickerField label="Color en agenda" value={item.color || "#3b82f6"} onChange={(v) => setCampo("color", v)} />
              )}

              {catalogoActivo.modo === "impuesto" && (
                <>
                  <InputLinea label="Porcentaje" type="number" value={item.porcentaje} onChange={(v) => setCampo("porcentaje", v)} placeholder="10" />
                  <CeldaModalSelector label="Operación" value={getOperacionLabel(item.operacion)} placeholder="Seleccionar" onOpen={() => setModalOperacion(true)} />
                </>
              )}

              {catalogoActivo.modo === "estado_sesion" && <ReglasEstadoSesion metadata={metadata} setMetadata={setMetadata} />}
              {catalogoActivo.modo === "tipo_plan" && <ReglasTipoPlan metadata={metadata} setMetadata={setMetadata} puedeModificarOwnerProrroga={puedeModificarOwnerProrroga} />}
            </div>

            <TextAreaLinea label="Descripción" value={item.descripcion} onChange={(v) => setCampo("descripcion", v)} placeholder="Descripción..." />

            {item.id && <ToggleLinea label="Activo" active={item.activo} onClick={() => setCampo("activo", !item.activo)} />}

            <button type="button" onClick={onSave} disabled={guardando} className="h-10 w-full rounded-xl bg-slate-950 text-xs font-black text-white disabled:opacity-60">
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </div>
      </div>

      {modalOperacion && (
        <SimpleSelectorModal
          titulo="Seleccionar operación"
          opciones={OPERACIONES}
          valorActual={item.operacion}
          onClose={() => setModalOperacion(false)}
          onSelect={(value) => { setCampo("operacion", value); setModalOperacion(false); }}
        />
      )}
    </>
  );
}

function ReglasEstadoSesion({ metadata, setMetadata }) {
  const reglas = [
    ["cobra_sesion", "Se cobra", "Genera o mantiene cuenta por cobrar cuando se cierre la sesión."],
    ["consume_sesion", "Consume sesión", "Descuenta 1 sesión/día del plan del paciente."],
    ["cuenta_asistencia", "Cuenta asistencia", "Aparece en Asistencias como terapia tomada."],
    ["prorrogable", "Puede prorrogar", "Permite gestionar prórroga si el plan también lo permite."],
    ["genera_reposicion", "Genera reposición", "Crea una sesión de recuperación para otro día."],
    ["requiere_autorizacion", "Requiere owner", "Necesita aprobación de owner/super owner."],
    ["bloquear_cambios", "Bloquea cambio de estado", "Cuando una sesión llega a este estado, ya no se puede cambiar sin autorización de owner/super owner."],
    ["requiere_comentario", "Requiere comentario", "Obliga a escribir una nota al cambiar a este estado."],
  ];

  return (
    <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 sm:p-4">
      <p className="text-xs font-black uppercase tracking-wide text-slate-500">Reglas para agenda y cobros</p>
      <p className="mt-1 text-xs font-bold text-slate-500">Ej: Realizada cobra/consume. Ausente justificada no cobra y prorroga si el plan lo permite.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {reglas.map(([key, label, descripcion]) => (
          <SwitchRegla
            key={key}
            label={label}
            descripcion={descripcion}
            active={Boolean(metadata?.[key])}
            onClick={() => {
              setMetadata(key, !metadata?.[key]);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function SelectorMini({ label, value, options, onChange }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      <select
        value={value || ""}
        onChange={(e) => onChange(e.target.value || null)}
        className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none focus:border-cyan-500"
      >
        <option value="">Seleccionar</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

function NumeroMini({ label, value, onChange, placeholder = "0" }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[10px] font-black uppercase tracking-wide text-slate-500">{label}</span>
      <input
        type="number"
        min="0"
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        placeholder={placeholder}
        className="h-10 w-full min-w-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-bold text-slate-700 outline-none focus:border-cyan-500"
      />
    </label>
  );
}

function ReglasTipoPlan({ metadata, setMetadata, puedeModificarOwnerProrroga = false }) {
  const modelo = metadata?.modelo_limite || "sesiones";
  const cicloCobro = getCicloCobroValue(metadata || {});
  const momentoCobro = getMomentoCobroValue(metadata || {});

  const setReglaProrroga = (modo) => {
    if (modo === "permite") {
      setMetadata("permite_prorroga", true);
      setMetadata("prorroga_requiere_autorizacion_owner", false);
      return;
    }

    if (modo === "owner") {
      if (!puedeModificarOwnerProrroga) return;
      setMetadata("permite_prorroga", false);
      setMetadata("prorroga_requiere_autorizacion_owner", true);
      return;
    }
  };

  const cambiarModelo = (value) => {
    setMetadata("modelo_limite", value);

    if (value === "sesiones") {
      setMetadata("cantidad_limite", metadata?.cantidad_limite || 10);
      setMetadata("intervalo_limite", null);
      setMetadata("ciclo_cobro", metadata?.ciclo_cobro || "renovacion");
      setMetadata("momento_cobro", momentoCobro || "antes_de_usar");
      return;
    }

    if (value === "dias") {
      setMetadata("cantidad_limite", metadata?.cantidad_limite || 3);
      setMetadata("intervalo_limite", metadata?.intervalo_limite || "semana");
      setMetadata("ciclo_cobro", metadata?.ciclo_cobro || "mensual");
      setMetadata("momento_cobro", momentoCobro || "antes_de_usar");
      return;
    }

    if (value === "sin_saldo") {
      setMetadata("cantidad_limite", null);
      setMetadata("intervalo_limite", null);
      setMetadata("ciclo_cobro", "evento");
      setMetadata("momento_cobro", "al_asistir");
    }
  };

  const tieneRegla = Boolean(metadata?.permite_prorroga) || Boolean(metadata?.prorroga_requiere_autorizacion_owner);

  return (
    <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-xs font-black uppercase tracking-wide text-slate-500">Generador de tipo de plan</p>
      <p className="mt-1 text-xs font-bold text-slate-500">
        El tipo de plan define cómo se usa el servicio y cuándo debe cobrarse. La evaluación inicial se configura desde Terapias, no como tipo de plan.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <SelectorMini
          label="Modelo de uso"
          value={modelo}
          onChange={cambiarModelo}
          options={[
            { id: "sesiones", label: "Por número de sesiones" },
            { id: "dias", label: "Por días en intervalo" },
            { id: "sin_saldo", label: "Evento único / sin saldo" },
          ]}
        />

        {modelo === "sesiones" && (
          <NumeroMini
            label="Cantidad de sesiones"
            value={metadata?.cantidad_limite}
            onChange={(v) => setMetadata("cantidad_limite", v)}
            placeholder="10"
          />
        )}

        {modelo === "dias" && (
          <>
            <NumeroMini
              label="Cantidad de días"
              value={metadata?.cantidad_limite}
              onChange={(v) => setMetadata("cantidad_limite", v)}
              placeholder="3"
            />

            <SelectorMini
              label="Intervalo de uso"
              value={metadata?.intervalo_limite || "semana"}
              onChange={(v) => setMetadata("intervalo_limite", v)}
              options={[
                { id: "semana", label: "Por semana" },
                { id: "quincena", label: "Por quincena" },
                { id: "mes", label: "Por mes" },
              ]}
            />
          </>
        )}

        <SelectorMini
          label="Ciclo de cobro"
          value={cicloCobro}
          onChange={(v) => setMetadata("ciclo_cobro", v)}
          options={[
            { id: "evento", label: "Por evento" },
            { id: "semanal", label: "Semanal" },
            { id: "quincenal", label: "Quincenal" },
            { id: "mensual", label: "Mensual" },
            { id: "renovacion", label: "Al renovar" },
          ]}
        />

        <SelectorMini
          label="Momento de cobro"
          value={momentoCobro}
          onChange={(v) => {
            setMetadata("momento_cobro", v);
            setMetadata("modelo_facturacion", null);
            setMetadata("vence_por", null);
          }}
          options={[
            { id: "antes_de_usar", label: "Antes de usar" },
            { id: "al_asistir", label: "Al asistir" },
            { id: "al_renovar", label: "Al renovar" },
          ]}
        />
      </div>

      <div className="mt-3 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-slate-500">Regla de prórroga / reposición</p>
            <p className="mt-1 text-[11px] font-bold text-slate-500">
              Elegí una sola opción. Si una se activa, la otra se apaga automáticamente.
            </p>
          </div>
          {!tieneRegla && (
            <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-black text-amber-700 ring-1 ring-amber-200">
              Requerido
            </span>
          )}
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <SwitchRegla
            label="Permite prórroga/reposición"
            descripcion="El sistema permite recuperar la sesión/día cuando el estado de agenda lo autorice."
            active={Boolean(metadata?.permite_prorroga)}
            onClick={() => setReglaProrroga("permite")}
          />

          <SwitchRegla
            label="Owner autoriza prórroga"
            descripcion={puedeModificarOwnerProrroga ? "La reposición debe autorizarla owner/super owner." : "Solo owner/super owner puede modificar esta opción."}
            active={Boolean(metadata?.prorroga_requiere_autorizacion_owner)}
            disabled={!puedeModificarOwnerProrroga}
            onClick={() => setReglaProrroga("owner")}
          />
        </div>
      </div>
    </div>
  );
}

function SwitchRegla({ label, descripcion, active, onClick, disabled = false }) {
  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`rounded-xl border px-4 py-3 text-left transition ${
        disabled
          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400 opacity-70"
          : active
            ? "border-emerald-200 bg-emerald-50 text-slate-900"
            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {label} <span className="text-[10px] font-black opacity-70">{active ? "Sí" : "No"}</span>
          </p>
          {descripcion && <p className="mt-1 text-[11px] font-bold leading-snug text-slate-500">{descripcion}</p>}
        </div>

        <span
          className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition ${
            active ? "bg-emerald-500" : "bg-slate-300"
          }`}
        >
          <span
            className={`h-4 w-4 rounded-full bg-white shadow transition ${
              active ? "translate-x-4" : "translate-x-0"
            }`}
          />
        </span>
      </div>
    </button>
  );
}

function ColorPickerField({ label, value, onChange }) {
  const colores = ["#3b82f6", "#06b6d4", "#22c55e", "#f59e0b", "#ef4444", "#a855f7", "#ec4899", "#64748b", "#111827", "#14b8a6", "#84cc16", "#f97316"];

  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center gap-3">
          <input type="color" value={value || "#3b82f6"} onChange={(e) => onChange(e.target.value)} className="h-10 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1" />
          <input value={value || "#3b82f6"} onChange={(e) => onChange(e.target.value)} className="h-10 flex-1 border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-black outline-none focus:border-cyan-500" />
        </div>
        <div className="mt-3 grid grid-cols-8 gap-2">
          {colores.map((color) => <button key={color} type="button" onClick={() => onChange(color)} className={`h-7 rounded-lg border ${value === color ? "border-slate-950 ring-2 ring-slate-300" : "border-slate-200"}`} style={{ backgroundColor: color }} title={color} />)}
        </div>
      </div>
    </div>
  );
}

function SimpleSelectorModal({ titulo, opciones, valorActual, onClose, onSelect }) {
  const [busqueda, setBusqueda] = useState("");
  const q = busqueda.trim().toLowerCase();
  const filtradas = opciones.filter((x) => x.label.toLowerCase().includes(q));

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <h2 className="text-xl font-black text-slate-950">{titulo}</h2>
          <button type="button" onClick={onClose} className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-black text-slate-700">Cerrar</button>
        </div>
        <div className="p-4">
          <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar..." autoFocus className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none focus:border-cyan-500" />
          <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200">
            {filtradas.map((item) => (
              <button key={item.id} type="button" onClick={() => onSelect(item.id)} className={`block w-full px-4 py-3 text-left text-sm font-black ${item.id === valorActual ? "bg-cyan-50 text-cyan-700" : "text-slate-700 hover:bg-slate-50"}`}>
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function InputLinea({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <input type={type} value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="h-10 w-full border-0 border-b border-slate-200 bg-transparent px-1 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500" />
    </div>
  );
}

function TextAreaLinea({ label, value, onChange, placeholder }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="min-h-28 w-full resize-none border-0 border-b border-slate-200 bg-transparent px-1 py-2 text-sm font-semibold outline-none placeholder:text-slate-400 focus:border-cyan-500" />
    </div>
  );
}

function CeldaModalSelector({ label, value, placeholder, onOpen }) {
  return (
    <div>
      <label className="mb-1 block text-xs font-black uppercase tracking-wide text-slate-500">{label}</label>
      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onOpen?.(); }} className="flex h-10 w-full cursor-pointer items-center justify-between gap-2 border-0 border-b border-slate-200 bg-transparent px-1 text-left text-sm font-semibold text-slate-800 transition hover:border-cyan-400 focus:border-cyan-500 focus:outline-none">
        <span className={value ? "truncate" : "truncate text-slate-400"}>{value || placeholder}</span>
        <span className="text-[10px] text-slate-400">⌄</span>
      </button>
    </div>
  );
}

function ToggleLinea({ label, active, onClick }) {
  return (
    <button type="button" onClick={onClick} className={`flex h-10 items-center justify-between rounded-xl px-4 text-sm font-black ${active ? "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
      <span>{label}</span><span>{active ? "Sí" : "No"}</span>
    </button>
  );
}

function MiniButton({ children, onClick, danger = false }) {
  return (
    <button type="button" onClick={onClick} className={`rounded-lg px-3 py-1.5 text-xs font-black ${danger ? "bg-rose-50 text-rose-700 hover:bg-rose-100" : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"}`}>
      {children}
    </button>
  );
}
