/**
 * Código de rol. Desde la migración 009 los roles son dinámicos (tabla
 * `roles`), por eso es `string` libre. Los 3 base: admin, encargado, cajero.
 */
export type Rol = string
export type EstadoTurno = 'abierto' | 'cerrado'
/**
 * Código de un medio de pago. Desde la migración 007 los medios son
 * dinámicos (tabla `medios_pago`), por eso es `string` libre y no un enum.
 * Los 4 base son: efectivo, debito, credito, transferencia.
 */
export type MedioPago = string
export type EstadoVenta = 'completada' | 'anulada'
/**
 * Lista de precios (mig 153). Dos listas fijas: minorista (precio_venta)
 * y mayorista (precio_mayorista, opcional por producto con fallback a
 * minorista cuando no está definido).
 */
export type ListaPrecio = 'minorista' | 'mayorista'
export type EstadoLote = 'activo' | 'agotado' | 'vencido' | 'dado_de_baja'
export type TipoMovimiento =
  | 'entrada'
  | 'salida'
  | 'ajuste'
  | 'ajuste_conteo'
  | 'merma'
  | 'venta'
  | 'consumo_produccion'
  | 'ingreso_produccion'
export type EstadoPedido =
  | 'borrador'
  | 'enviado'
  | 'recibido'
  | 'recepcion_parcial'
  | 'cancelado'
export type EstadoCuentaPagar = 'pendiente' | 'pagada' | 'vencida'
export type EstadoSugerencia =
  | 'pendiente'
  | 'en_proceso'
  | 'resuelta'
  | 'descartada'

/** Valor JSON genérico (para argumentos jsonb de funciones RPC). */
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

// ─── usuarios ────────────────────────────────────────────────────────────────

export type UsuarioRow = {
  id: string
  email: string
  nombre: string
  rol: Rol
  activo: boolean
  created_at: string
}

export type UsuarioInsert = {
  id?: string
  email: string
  nombre: string
  rol: Rol
  activo?: boolean
  created_at?: string
}

export type UsuarioUpdate = {
  email?: string
  nombre?: string
  rol?: Rol
  activo?: boolean
}

// ─── categorias ──────────────────────────────────────────────────────────────

export type CategoriaRow = {
  id: number
  nombre: string
  descripcion: string | null
  created_at: string
}

export type CategoriaInsert = {
  id?: number
  nombre: string
  descripcion?: string | null
  created_at?: string
}

export type CategoriaUpdate = {
  nombre?: string
  descripcion?: string | null
}

// ─── proveedores ─────────────────────────────────────────────────────────────

export type ProveedorRow = {
  id: number
  nombre: string
  telefono: string | null
  email: string | null
  dias_entrega: number | null
  condicion_pago: string | null
  cuit: string | null
  razon_social: string | null
  condicion_iva: string | null
  domicilio: string | null
  /** Reposición (mig 151): null = usa el default global de config_compras. */
  dias_cobertura_objetivo: number | null
  dias_seguridad: number | null
  frecuencia_reposicion_dias: number | null
  /** Calendario real (mig 152): días de la semana 0=dom…6=sáb. null = usa frecuencia fija. */
  dias_toma_pedido: number[] | null
  dias_entrega_semana: number[] | null
  created_at: string
}

export type ProveedorInsert = {
  id?: number
  nombre: string
  telefono?: string | null
  email?: string | null
  dias_entrega?: number | null
  condicion_pago?: string | null
  cuit?: string | null
  razon_social?: string | null
  condicion_iva?: string | null
  domicilio?: string | null
  dias_cobertura_objetivo?: number | null
  dias_seguridad?: number | null
  frecuencia_reposicion_dias?: number | null
  dias_toma_pedido?: number[] | null
  dias_entrega_semana?: number[] | null
  created_at?: string
}

export type ProveedorUpdate = {
  nombre?: string
  telefono?: string | null
  email?: string | null
  dias_entrega?: number | null
  condicion_pago?: string | null
  cuit?: string | null
  razon_social?: string | null
  condicion_iva?: string | null
  domicilio?: string | null
  dias_cobertura_objetivo?: number | null
  dias_seguridad?: number | null
  frecuencia_reposicion_dias?: number | null
  dias_toma_pedido?: number[] | null
  dias_entrega_semana?: number[] | null
}

// ─── clientes (FASE 3 — CRM) ─────────────────────────────────────────────────

export type ClienteRow = {
  id: number
  nombre: string
  telefono: string | null
  email: string | null
  documento: string | null
  direccion: string | null
  notas: string | null
  activo: boolean
  /** Lista de precios asignada: el POS la aplica sola al elegirlo (mig 153). */
  lista_precio: ListaPrecio
  created_at: string
  updated_at: string
}

export type ClienteInsert = {
  id?: number
  nombre: string
  telefono?: string | null
  email?: string | null
  documento?: string | null
  direccion?: string | null
  notas?: string | null
  activo?: boolean
  lista_precio?: ListaPrecio
  created_at?: string
  updated_at?: string
}

export type ClienteUpdate = {
  nombre?: string
  telefono?: string | null
  email?: string | null
  documento?: string | null
  direccion?: string | null
  notas?: string | null
  activo?: boolean
  lista_precio?: ListaPrecio
  updated_at?: string
}

/** Fila de la vista `vista_clientes`: cliente + métricas de compra. */
export type VistaClienteRow = ClienteRow & {
  cantidad_compras: number
  total_gastado: number
  ultima_compra: string | null
  /** Saldo de cuenta corriente (fiado): positivo = debe. Mig 139. */
  saldo_cta_cte: number
  /** Tope de fiado. null = sin fila en limite_credito (no se le fía). */
  limite_credito: number | null
}

// ─── empleados (RR.HH.) ──────────────────────────────────────────────────────

export type UnidadNegocio = 'hola_express' | 'nor_construcciones' | 'otra'
/** Nivel en la cadena de mando (Manual Maestro §3, mig 229). */
export type RolOperativo =
  | 'direccion'
  | 'responsable_general'
  | 'encargado'
  | 'pivote'
  | 'cajero'
  | 'fiambreria'
  | 'compras'
  | 'otro'
export type TipoContrato =
  | 'relacion_dependencia'
  | 'monotributista'
  | 'informal_a_regularizar'
export type TipoDocumentoEmpleado =
  | 'dni'
  | 'cuil'
  | 'contrato'
  | 'apto_medico'
  | 'certificado'
  | 'otro'

export type EmpleadoRow = {
  id: number
  legajo: string
  nombre: string
  apellido: string | null
  dni: string | null
  /** Documento legacy (se conserva por compatibilidad con cta. cte.). */
  documento: string | null
  cuil: string | null
  fecha_nacimiento: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  unidad_negocio: UnidadNegocio
  puesto: string | null
  fecha_ingreso: string | null
  fecha_egreso: string | null
  tipo_contrato: TipoContrato
  banco_cbu_alias: string | null
  reloj_id: number | null
  foto_url: string | null
  usuario_id: string | null
  notas: string | null
  activo: boolean
  /** Cadena de mando (mig 229). */
  rol_operativo: RolOperativo
  /** Jefe directo (empleados.id); null = raíz del organigrama. */
  reporta_a: number | null
  created_at: string
  updated_at: string
}

/**
 * Empleado con su sueldo embebido (tabla gateada `empleado_sueldo`). Para un
 * rol sin permiso 'rrhh_sueldos' el embed viene null → sueldo/valor_hora 0:
 * no ve los montos (RLS, no sólo ocultar en UI). Mismo patrón que el costo.
 */
export type EmpleadoConSueldo = EmpleadoRow & {
  sueldo_basico: number
  valor_hora: number
}

export type EmpleadoInsert = {
  id?: number
  legajo?: string
  nombre: string
  apellido?: string | null
  dni?: string | null
  documento?: string | null
  cuil?: string | null
  fecha_nacimiento?: string | null
  telefono?: string | null
  email?: string | null
  direccion?: string | null
  unidad_negocio?: UnidadNegocio
  puesto?: string | null
  fecha_ingreso?: string | null
  fecha_egreso?: string | null
  tipo_contrato?: TipoContrato
  banco_cbu_alias?: string | null
  reloj_id?: number | null
  foto_url?: string | null
  usuario_id?: string | null
  notas?: string | null
  activo?: boolean
  rol_operativo?: RolOperativo
  reporta_a?: number | null
  /** Virtual: el query lo escribe en `empleado_sueldo`, no en `empleados`. */
  sueldo_basico?: number
}

export type EmpleadoUpdate = Partial<EmpleadoInsert> & {
  updated_at?: string
}

// ─── Incidencias y sanciones (migs 230–232) ──────────────────────────
export type GravedadIncidencia = 'leve' | 'grave'
export type EstadoIncidencia = 'abierta' | 'cerrada'
export type TipoSancion =
  | 'llamado_atencion'
  | 'apercibimiento'
  | 'suspension'
  | 'exclusion'

export type TipologiaIncidenciaRow = {
  id: number
  codigo: string
  nombre: string
  gravedad_default: GravedadIncidencia
  orden: number
  activa: boolean
}

export type IncidenciaRow = {
  id: number
  empleado_id: number
  tipologia_id: number
  fecha: string
  turno_id: number | null
  tarea_turno_id: string | null
  descripcion: string
  gravedad: GravedadIncidencia
  /** 1 = registro, 2 = observación formal, 3 = escalada (misma tipología en 30 días). */
  instancia: number
  reincidencias_30d: number
  escalada: boolean
  accion_correctiva: string | null
  estado: EstadoIncidencia
  cerrada_at: string | null
  cerrada_por: string | null
  registrada_por: string
  created_at: string
  updated_at: string
}

export type IncidenciaInsert = Partial<IncidenciaRow> & {
  empleado_id: number
  tipologia_id: number
  fecha: string
  descripcion: string
  gravedad: GravedadIncidencia
  instancia: number
  registrada_por: string
}

export type SancionRow = {
  id: number
  empleado_id: number
  tipo: TipoSancion
  fecha: string
  motivo: string
  dias_suspension: number | null
  referencia_acta: string | null
  resolucion: string | null
  va_al_legajo: boolean
  aplicada_por: string
  anulada_at: string | null
  anulada_por: string | null
  motivo_anulacion: string | null
  created_at: string
}

export type SancionInsert = Partial<SancionRow> & {
  empleado_id: number
  tipo: TipoSancion
  fecha: string
  motivo: string
  va_al_legajo: boolean
  aplicada_por: string
}

export type SancionIncidenciaRow = {
  sancion_id: number
  incidencia_id: number
}

// ─── Pase de turno (migs 233–234) ─────────────────────────────────────
export type EstadoPaseTurno = 'borrador' | 'entregado' | 'recibido'

/** Ítem del bloque "pendientes" (jsonb[] validado en la RPC). */
export type PendientePase = {
  texto: string
  responsable_empleado_id: number | null
  hecho: boolean
}

export type PaseTurnoRow = {
  id: number
  fecha: string
  turno_saliente_id: number
  turno_entrante_id: number | null
  saliente_empleado_id: number
  entrante_empleado_id: number | null
  estado: EstadoPaseTurno
  reposicion: string | null
  orden_limpieza: string | null
  novedades: string | null
  pendientes: PendientePase[]
  conforme_reposicion: boolean | null
  conforme_orden: boolean | null
  conforme_novedades: boolean | null
  conforme_pendientes: boolean | null
  observaciones_entrante: string | null
  entregado_at: string | null
  recibido_at: string | null
  created_at: string
  updated_at: string
}

export type PaseTurnoInsert = Partial<PaseTurnoRow> & {
  fecha: string
  turno_saliente_id: number
  saliente_empleado_id: number
}

export type EmpleadoSueldoRow = {
  empleado_id: number
  sueldo_basico: number
  valor_hora: number
  updated_at: string
}

export type EmpleadoDocumentoRow = {
  id: string
  empleado_id: number
  tipo: TipoDocumentoEmpleado
  /** Path dentro del bucket privado `rrhh-docs`. */
  archivo_url: string
  nombre_archivo: string | null
  fecha_vencimiento: string | null
  notas: string | null
  usuario_id: string | null
  created_at: string
}

export type EmpleadoDocumentoInsert = {
  id?: string
  empleado_id: number
  tipo: TipoDocumentoEmpleado
  archivo_url: string
  nombre_archivo?: string | null
  fecha_vencimiento?: string | null
  notas?: string | null
  usuario_id?: string | null
}

export type RrhhConfigRow = {
  clave: string
  valor: Json
  descripcion: string | null
  updated_at: string
}

// ─── asistencia / fichajes (Sprint 2) ────────────────────────────────────────

export type NombreTurno = 'manana' | 'tarde' | 'noche'
export type TipoFichaje = 'entrada' | 'salida' | 'marcacion' | 'correccion'
export type OrigenFichaje = 'import_reloj' | 'kiosco' | 'manual_admin' | 'app'
export type EstadoHorario =
  | 'planificado'
  | 'cubierto'
  | 'ausente'
  | 'franco'
  | 'licencia'
export type EstadoAsistencia =
  | 'presente'
  | 'tardanza'
  | 'ausente_justificado'
  | 'ausente_injustificado'
  | 'franco'
  | 'licencia'
  | 'incompleto'
  | 'sin_turno'

export type TurnoPlantillaRow = {
  id: number
  nombre: NombreTurno
  hora_inicio: string
  hora_fin: string
  cruza_medianoche: boolean
  tolerancia_min: number
  activo: boolean
}

/** Mínimo de personas por turno y día de semana (mig 255). dia_semana 0=domingo…6; null = todos. */
export type DotacionRequeridaRow = {
  id: number
  turno_id: number
  dia_semana: number | null
  minimo: number
  updated_at: string
}

export type DotacionRequeridaInsert = {
  id?: number
  turno_id: number
  dia_semana?: number | null
  minimo: number
}

export type HorarioAsignadoRow = {
  id: string
  empleado_id: number
  turno_id: number | null
  fecha: string
  estado: EstadoHorario
  notas: string | null
  usuario_id: string | null
  /** Patrón que generó la fila (mig 236); null = carga manual. */
  patron_id: number | null
  created_at: string
}

export type HorarioAsignadoInsert = {
  id?: string
  empleado_id: number
  turno_id?: number | null
  fecha: string
  estado?: EstadoHorario
  notas?: string | null
  usuario_id?: string | null
  patron_id?: number | null
}

// ─── Patrones de cronograma (migs 236–237) ────────────────────────────
export type TipoPatronCronograma = 'franco_rotativo' | 'noche_ab' | 'bloques_alternados'

export type PatronCronogramaRow = {
  id: number
  nombre: string
  tipo: TipoPatronCronograma
  turno_id: number | null
  /** Primer día de la semana 1 del ciclo (lunes en noche_ab). */
  fecha_ancla: string
  /** franco_rotativo: posiciones 0..6 desde el ancla con franco, en orden de rotación. */
  orden_dias: number[]
  /** bloques_alternados: días corridos por persona (mig 246). */
  bloque_dias: number
  pivote_empleado_id: number | null
  activo: boolean
  notas: string | null
  created_at: string
  updated_at: string
}

export type PatronCronogramaInsert = Partial<PatronCronogramaRow> & {
  nombre: string
  tipo: TipoPatronCronograma
  fecha_ancla: string
}

export type PatronMiembroRow = {
  patron_id: number
  empleado_id: number
  orden: number
  /** Turno habitual del miembro; null = turno del patrón. */
  turno_id: number | null
}

export type FichajeRow = {
  id: string
  empleado_id: number
  tipo: TipoFichaje
  momento: string
  origen: OrigenFichaje
  fichaje_corregido_id: string | null
  import_id: string | null
  usuario_id: string | null
  notas: string | null
  created_at: string
}

export type AsistenciaDiariaRow = {
  empleado_id: number
  fecha: string
  turno_id: number | null
  entrada_real: string | null
  salida_real: string | null
  minutos_trabajados: number
  minutos_tardanza: number
  horas_extra_50: number
  horas_extra_100: number
  estado: EstadoAsistencia
  marcaciones: number
  updated_at: string
}

export type ImportacionFichajesRow = {
  id: string
  usuario_id: string | null
  archivo_nombre: string | null
  periodo_desde: string | null
  periodo_hasta: string | null
  total_marcaciones: number
  nuevas: number
  duplicadas: number
  sin_match: number
  dias_recalculados: number
  estado: string
  created_at: string
}

export type ImportacionFichajesInsert = {
  id?: string
  usuario_id?: string | null
  archivo_nombre?: string | null
  periodo_desde?: string | null
  periodo_hasta?: string | null
  total_marcaciones?: number
  estado?: string
}

// ─── tareas operativas (Sprint 3) ────────────────────────────────────────────

export type PrioridadTarea = 'baja' | 'media' | 'alta'
/** 'completada' se muestra "Hecha"; 'no_se_pudo' llega con Tareas v2 (mig 261). */
export type EstadoTareaTurno =
  | 'pendiente'
  | 'en_curso'
  | 'completada'
  | 'no_se_pudo'
  | 'vencida'
  | 'cancelada'
export type ModoTarea = 'individual' | 'grupal'
export type TipoRecurrenciaTarea = 'dias_semana' | 'dia_mes' | 'cada_n_dias'
export type AlcanceTarea = 'empleados' | 'todos' | 'puesto'
/** mig 251: puntual (con hora), continua (todo el turno), bloque (descanso / pase). */
export type TipoActividadTarea = 'puntual' | 'continua' | 'bloque'
/** Tareas v2 (mig 263). */
export type AreaTarea =
  | 'atencion_caja'
  | 'produccion_fiambreria'
  | 'reposicion_limpieza'
  | 'control_seguridad'
export type OrigenTarea = 'rutina' | 'puntual'
export type MotivoNoSePudo = 'falto_insumo' | 'no_alcanzo_tiempo' | 'se_rompio' | 'otro'
export type EstadoPedidoTarea = 'pendiente' | 'aprobado' | 'rechazado'
export type TipoEventoTarea =
  | 'creada' | 'editada' | 'iniciada' | 'completada' | 'no_se_pudo' | 'reabierta'
  | 'hora_corregida' | 'cancelada' | 'pedido_quitar' | 'pedido_aprobado' | 'pedido_rechazado'
  | 'aviso_atraso' | 'trasladada' | 'rechazada' | 'quitada' | 'reactivada' | 'agenda_actualizada'
  | 'turno_editado' | 'reasignada' | 'nota_editada' | 'checklist_paso' | 'pedido_deshecho'
  | 'registro_completo'
/** Desde cuándo rige un cambio de la rutina (mig 279). */
export type AplicaDesde = 'hoy' | 'manana'

export type TareaRecurrenteRow = {
  id: string
  titulo: string
  descripcion: string | null
  /** DEPRECADO (mig 158): manda `alcance` + tareas_recurrentes_asignados. */
  empleado_id: number | null
  turno_id: number | null
  dias_semana: number[]
  prioridad: PrioridadTarea
  requiere_evidencia: boolean
  activa: boolean
  alcance: AlcanceTarea
  /** alcance 'puesto' (mig 248): roles operativos que la hacen, resueltos contra el cronograma del día. */
  roles_puesto: RolOperativo[]
  modo: ModoTarea
  tipo_recurrencia: TipoRecurrenciaTarea
  dia_mes: number | null
  cada_n_dias: number | null
  fecha_base: string | null
  vigencia_desde: string | null
  vigencia_hasta: string | null
  /** mig 251: hora del reloj (HH:mm:ss) o null = durante el turno. */
  hora: string | null
  /** mig 251: alternativa a hora, minutos desde hora_inicio del turno. */
  minutos_desde_inicio: number | null
  duracion_min: number | null
  /** Minutos desde `hora` para completarla; null = duracion_min. */
  ventana_min: number | null
  tipo_actividad: TipoActividadTarea
  checklist: string[]
  usuario_id: string | null
  created_at: string
  /** Tareas v2 (mig 263). */
  area: AreaTarea | null
  privada: boolean
  avisar_atraso_min: number | null
  /** Cambio "desde mañana": hasta el día anterior rige version_anterior. */
  cambios_desde: string | null
  version_anterior: Json | null
  codigo: string | null
  updated_at: string
  updated_by: string | null
}

export type TareaRecurrenteInsert = {
  id?: string
  titulo: string
  descripcion?: string | null
  empleado_id?: number | null
  turno_id?: number | null
  dias_semana?: number[]
  prioridad?: PrioridadTarea
  requiere_evidencia?: boolean
  activa?: boolean
  alcance?: AlcanceTarea
  roles_puesto?: RolOperativo[]
  modo?: ModoTarea
  tipo_recurrencia?: TipoRecurrenciaTarea
  dia_mes?: number | null
  cada_n_dias?: number | null
  fecha_base?: string | null
  vigencia_desde?: string | null
  vigencia_hasta?: string | null
  hora?: string | null
  minutos_desde_inicio?: number | null
  duracion_min?: number | null
  ventana_min?: number | null
  tipo_actividad?: TipoActividadTarea
  checklist?: string[]
  usuario_id?: string | null
}

export type TareaRecurrenteAsignadoRow = {
  plantilla_id: string
  empleado_id: number
}

export type TareaTurnoRow = {
  id: string
  plantilla_id: string | null
  titulo: string
  descripcion: string | null
  /** NULL = instancia grupal (participantes en tareas_turno_participantes). */
  empleado_id: number | null
  turno_id: number | null
  fecha: string
  prioridad: PrioridadTarea
  requiere_evidencia: boolean
  estado: EstadoTareaTurno
  evidencia_url: string | null
  completada_por: number | null
  completada_at: string | null
  modo: ModoTarea
  rechazada_por: string | null
  rechazada_at: string | null
  motivo_rechazo: string | null
  rechazos_count: number
  /** Reasignada a mano por gestión (mig 248): la sincronización con el cronograma no la toca. */
  fijada: boolean
  notas: string | null
  /** mig 251: hora del reloj (HH:mm:ss) o null = durante el turno. La fecha es el día en que EMPIEZA el turno. */
  hora: string | null
  duracion_min: number | null
  ventana_min: number | null
  tipo_actividad: TipoActividadTarea
  checklist: string[]
  iniciada_por: number | null
  iniciada_at: string | null
  motivo_omision: string | null
  /** Traslado al turno siguiente (mig 253): de dónde viene / a dónde fue. */
  trasladada_de: string | null
  trasladada_a: string | null
  usuario_id: string | null
  created_at: string
  /** Tareas v2 (mig 263). */
  origen: OrigenTarea
  area: AreaTarea | null
  privada: boolean
  minutos_desde_inicio: number | null
  inicio_at: string | null
  fin_at: string | null
  limite_at: string | null
  todo_el_turno: boolean
  motivo_no_se_pudo: MotivoNoSePudo | null
  detalle_motivo: string | null
  nota_proximo_turno: string | null
  avisar_atraso_min: number | null
  aviso_atraso_enviado_at: string | null
  checklist_estado: boolean[]
  contenido_tocado_at: string | null
  asignacion_manual: boolean
  empleado_rutina_id: number | null
  roles_puesto: RolOperativo[] | null
  iniciada_por_usuario: string | null
  completada_por_usuario: string | null
  iniciada_at_original: string | null
  completada_at_original: string | null
}

export type TareaTurnoInsert = {
  id?: string
  plantilla_id?: string | null
  titulo: string
  descripcion?: string | null
  empleado_id?: number | null
  turno_id?: number | null
  fecha: string
  prioridad?: PrioridadTarea
  requiere_evidencia?: boolean
  estado?: EstadoTareaTurno
  modo?: ModoTarea
  fijada?: boolean
  notas?: string | null
  hora?: string | null
  duracion_min?: number | null
  ventana_min?: number | null
  tipo_actividad?: TipoActividadTarea
  checklist?: string[]
  usuario_id?: string | null
}

export type TareaTurnoParticipanteRow = {
  tarea_id: string
  empleado_id: number
}

/** Registro de cambios de tareas (mig 264): solo inserción, por funciones. */
export type TareaEventoRow = {
  id: number
  created_at: string
  transaccion: number
  entidad: 'agenda' | 'rutina' | 'pedido' | 'turno' | 'sistema'
  tipo: TipoEventoTarea
  tarea_turno_id: string | null
  tarea_recurrente_id: string | null
  pedido_id: number | null
  turno_id: number | null
  fecha: string | null
  titulo: string | null
  privada: boolean
  duenos: number[]
  actor_usuario_id: string | null
  actor_empleado_id: number | null
  actor_nombre: string | null
  en_nombre_de: number[]
  antes: Json | null
  despues: Json | null
  motivo: string | null
  origen: string | null
}

/** Pedido de la encargada para quitar una tarea de la rutina (mig 264). */
export type TareaPedidoRow = {
  id: number
  created_at: string
  tarea_recurrente_id: string
  tipo: 'quitar'
  motivo: string | null
  pedido_por: string | null
  pedido_por_empleado: number | null
  estado: EstadoPedidoTarea
  resuelto_por: string | null
  resuelto_at: string | null
  nota_resolucion: string | null
}

/** Aviso de tarea atrasada (mig 293): lo crea el control de atrasos del sistema. */
export type TareaAvisoRow = {
  id: number
  created_at: string
  tarea_turno_id: string
  fecha: string
  turno_id: number | null
  titulo: string
  privada: boolean
  duenos: number[]
  duenos_nombres: string | null
  para: 'encargada' | 'admin'
  destinatarios: string[]
  destinatarios_nombres: string | null
  limite_at: string
  minutos_atraso: number
  resuelto_at: string | null
  resolucion: 'hecha' | 'no_se_pudo' | 'cancelada' | 'sin_hacer' | 'otra' | null
}

/** Foto del resumen semanal de tareas (mig 295), guardada cada lunes 08:00. */
export type TareaResumenRow = {
  semana_desde: string
  created_at: string
  datos: Json
}

/** Fila de historial (fn_tarea_historial, mig 278). */
export type TareaHistorialRow = {
  id: number
  created_at: string
  tipo: TipoEventoTarea
  actor_nombre: string | null
  en_nombre_de: string | null
  antes: Json | null
  despues: Json | null
  motivo: string | null
  origen: string | null
}

// ─── novedades_empleado ──────────────────────────────────────────────────────

export type NovedadEmpleadoRow = {
  id: number
  empleado_id: number
  periodo: string
  tipo: string
  concepto: string | null
  monto: number
  /** Fecha del hecho (mig 142). */
  fecha: string
  /** Cuenta debitada si el adelanto salió con plata real (mig 142). */
  cuenta_id: number | null
  movimiento_id: number | null
  asiento_id: number | null
  usuario_id: string | null
  created_at: string
}

export type NovedadEmpleadoInsert = {
  empleado_id: number
  periodo: string
  tipo: string
  concepto?: string | null
  monto: number
  fecha?: string
  cuenta_id?: number | null
  movimiento_id?: number | null
  asiento_id?: number | null
  usuario_id?: string | null
}

// ─── liquidaciones / recibos de sueldo ───────────────────────────────────────

export type LiquidacionRow = {
  id: number
  periodo: string
  estado: string
  aportes_porcentaje: number
  total_bruto: number
  total_aportes: number
  total_neto: number
  asiento_id: number | null
  cuenta_id: number | null
  fecha_pago: string | null
  usuario_id: string | null
  created_at: string
  confirmada_at: string | null
}

export type ReciboSueldoRow = {
  id: number
  liquidacion_id: number
  empleado_id: number
  sueldo_basico: number
  haberes_extra: number
  bruto: number
  aportes: number
  adelantos: number
  otros_descuentos: number
  descuento_cta_cte: number
  neto: number
  pagado: boolean
  fecha_pago: string | null
  created_at: string
}

// ─── cuenta corriente del empleado ───────────────────────────────────────────

export type TipoMovimientoCtaCte =
  | 'consumo'
  | 'pago_libre'
  | 'descuento_sueldo'
  | 'ajuste'

export type CuentaCorrienteEmpleadoRow = {
  id: number
  empleado_id: number
  fecha: string
  tipo: TipoMovimientoCtaCte
  concepto: string | null
  /** Monto con signo: positivo aumenta deuda, negativo la cancela. */
  monto: number
  /** Recibo legacy que consumió el saldo (modelo viejo recibos_sueldo). */
  recibo_id: number | null
  /** Recibo del modelo nuevo (Sprint 4) que consumió el saldo. */
  liquidacion_recibo_id: number | null
  /** Venta del POS que originó el consumo (fiado, mig 139). */
  venta_id: number | null
  /** Turno de caja si el movimiento nació en el POS (mig 139). */
  turno_id: number | null
  /** Cuenta de tesorería acreditada si el cobro entró por Finanzas. */
  cuenta_id: number | null
  movimiento_id: number | null
  asiento_id: number | null
  usuario_id: string | null
  created_at: string
}

export type CuentaCorrienteEmpleadoInsert = {
  id?: number
  empleado_id: number
  fecha?: string
  tipo: TipoMovimientoCtaCte
  concepto?: string | null
  monto: number
  recibo_id?: number | null
  liquidacion_recibo_id?: number | null
  venta_id?: number | null
  turno_id?: number | null
  cuenta_id?: number | null
  movimiento_id?: number | null
  asiento_id?: number | null
  usuario_id?: string | null
}

export type EmpleadoConSaldo = EmpleadoRow & {
  saldo_cta_cte: number
}

// ─── cuenta corriente de clientes (fiado, mig 139) ───────────────────────────

/** El cliente nunca tiene 'descuento_sueldo' (check en la tabla). */
export type CuentaCorrienteClienteRow = {
  id: number
  cliente_id: number
  fecha: string
  tipo: TipoMovimientoCtaCte
  concepto: string | null
  /** Monto con signo: positivo aumenta deuda, negativo la cancela. */
  monto: number
  venta_id: number | null
  turno_id: number | null
  cuenta_id: number | null
  movimiento_id: number | null
  asiento_id: number | null
  usuario_id: string | null
  created_at: string
}

export type CuentaCorrienteClienteInsert = {
  id?: number
  cliente_id: number
  fecha?: string
  tipo: TipoMovimientoCtaCte
  concepto?: string | null
  monto: number
  venta_id?: number | null
  turno_id?: number | null
  cuenta_id?: number | null
  movimiento_id?: number | null
  asiento_id?: number | null
  usuario_id?: string | null
}

/** Tope de fiado por deudor (cliente XOR empleado). Sin fila o 0 = no se fía. */
export type LimiteCreditoRow = {
  id: number
  cliente_id: number | null
  empleado_id: number | null
  monto: number
  nota: string | null
  usuario_id: string | null
  updated_at: string
}

export type LimiteCreditoInsert = {
  id?: number
  cliente_id?: number | null
  empleado_id?: number | null
  monto: number
  nota?: string | null
  usuario_id?: string | null
  updated_at?: string
}

export type TipoDeudorCtaCte = 'cliente' | 'empleado'

/** Fila que devuelve fn_buscar_deudores (buscador unificado del POS). */
export type DeudorBuscado = {
  deudor_tipo: TipoDeudorCtaCte
  deudor_id: number
  nombre: string
  documento: string | null
  /** Saldo actual: positivo = debe. */
  saldo: number
  tiene_cupo: boolean
  /** Crédito disponible. NULL para empleados (revelaría el sueldo). */
  disponible: number | null
}

// ─── liquidaciones modelo nuevo (Sprint 4 · D5) ──────────────────────────────

export type EstadoLiquidacion = 'borrador' | 'confirmada' | 'pagada'
export type ClaseRenglon = 'haber' | 'descuento'
/** Conceptos posibles de un renglón del recibo. */
export type CodigoRenglon =
  | 'basico'
  | 'presentismo'
  | 'he_50'
  | 'he_100'
  | 'sac'
  | 'bono'
  | 'otro'
  | 'adelanto'
  | 'descuento'
  | 'ctacte'

export type LiquidacionLoteRow = {
  id: number
  periodo: string
  tipo: string
  estado: EstadoLiquidacion
  total_remunerativo: number
  total_descuentos: number
  total_neto: number
  asiento_id: number | null
  cuenta_id: number | null
  fecha_pago: string | null
  usuario_id: string | null
  created_at: string
  confirmada_at: string | null
}

export type LiquidacionReciboRow = {
  id: number
  lote_id: number
  empleado_id: number
  sueldo_basico: number
  valor_hora: number
  dias_trabajados: number
  dias_ausente_injust: number
  tardanzas: number
  he50_horas: number
  he100_horas: number
  presentismo_perdido: boolean
  total_remunerativo: number
  total_descuentos: number
  neto: number
  pagado: boolean
  fecha_pago: string | null
  created_at: string
}

export type LiquidacionRenglonRow = {
  id: number
  recibo_id: number
  codigo: CodigoRenglon
  clase: ClaseRenglon
  descripcion: string
  base: number | null
  cantidad: number | null
  monto: number
  orden: number
}

export type FeriadoRow = {
  fecha: string
  nombre: string
  ambito: string
  created_at: string
}

export type FeriadoInsert = {
  fecha: string
  nombre: string
  ambito?: string
}

// ─── desempeño (Sprint 5) ─────────────────────────────────────────────────────

export type EvaluacionDesempenoRow = {
  id: number
  empleado_id: number
  periodo: string
  puntaje_asistencia: number | null
  puntaje_tareas: number | null
  puntaje_manual: number | null
  puntaje_total: number | null
  dias_trabajados: number
  tardanzas: number
  ausencias: number
  tareas_asignadas: number
  tareas_completadas: number
  comentario: string | null
  usuario_id: string | null
  created_at: string
  updated_at: string
}

export type EvaluacionDesempenoInsert = {
  empleado_id: number
  periodo: string
  puntaje_manual?: number | null
  comentario?: string | null
  usuario_id?: string | null
}

/** Fila calculada en vivo por `fn_calcular_evaluacion` (auto + manual guardado). */
export type EvaluacionCalculadaRow = {
  empleado_id: number
  nombre: string
  apellido: string | null
  legajo: string
  puesto: string | null
  dias_esperados: number
  dias_presente: number
  tardanzas: number
  ausencias: number
  incompletos: number
  tareas_asignadas: number
  tareas_completadas: number
  puntaje_asistencia: number | null
  puntaje_tareas: number | null
  puntaje_manual: number | null
  puntaje_total: number | null
  comentario: string | null
  evaluado_at: string | null
}

// ─── proyectos y tareas (FASE 5) ─────────────────────────────────────────────

export type ProyectoRow = {
  id: number
  nombre: string
  descripcion: string | null
  estado: string
  fecha_limite: string | null
  usuario_id: string | null
  tablero_id: number
  orden: number
  created_at: string
  updated_at: string
}

export type ProyectoInsert = {
  id?: number
  nombre: string
  descripcion?: string | null
  estado?: string
  fecha_limite?: string | null
  usuario_id?: string | null
  tablero_id: number
  orden?: number
}

export type ProyectoUpdate = Partial<ProyectoInsert> & {
  updated_at?: string
}

/** Fila de `vista_proyectos`: proyecto + avance. */
export type VistaProyectoRow = ProyectoRow & {
  total_tareas: number
  tareas_hechas: number
}

export type Recurrencia = 'none' | 'diaria' | 'semanal' | 'mensual' | 'anual'

export type TareaRow = {
  id: number
  proyecto_id: number
  titulo: string
  descripcion: string | null
  estado: string
  prioridad: string
  responsable_id: string | null
  fecha_limite: string | null
  creado_por: string | null
  completada_at: string | null
  recurrencia: Recurrencia
  created_at: string
  updated_at: string
}

export type TareaInsert = {
  id?: number
  proyecto_id: number
  titulo: string
  descripcion?: string | null
  estado?: string
  prioridad?: string
  responsable_id?: string | null
  fecha_limite?: string | null
  creado_por?: string | null
  completada_at?: string | null
  recurrencia?: Recurrencia
}

export type TareaUpdate = Partial<Omit<TareaInsert, 'proyecto_id'>> & {
  updated_at?: string
}

export type VistaTareaRow = TareaRow & {
  total_subtareas: number
  subtareas_hechas: number
}

// ─── subtareas (checklist dentro de una tarea) ────────────────────────────────

export type SubtareaRow = {
  id: number
  tarea_id: number
  titulo: string
  hecha: boolean
  responsable_id: string | null
  orden: number
  completada_at: string | null
  created_at: string
  updated_at: string
}

export type SubtareaInsert = {
  id?: number
  tarea_id: number
  titulo: string
  hecha?: boolean
  responsable_id?: string | null
  orden?: number
  completada_at?: string | null
}

export type SubtareaUpdate = Partial<Omit<SubtareaInsert, 'tarea_id'>> & {
  updated_at?: string
}

// ─── tableros (agrupan proyectos + miembros con rol) ──────────────────────────

export type RolTablero = 'lector' | 'editor' | 'admin'

export type TableroRow = {
  id: number
  nombre: string
  descripcion: string | null
  color: string
  imagen_url: string | null
  archivado: boolean
  creado_por: string | null
  created_at: string
  updated_at: string
}

export type TableroInsert = {
  id?: number
  nombre: string
  descripcion?: string | null
  color?: string
  imagen_url?: string | null
  archivado?: boolean
  creado_por?: string | null
}

export type TableroUpdate = Partial<TableroInsert> & {
  updated_at?: string
}

export type TableroMiembroRow = {
  tablero_id: number
  usuario_id: string
  rol: RolTablero
  agregado_at: string
}

export type TableroMiembroInsert = {
  tablero_id: number
  usuario_id: string
  rol?: RolTablero
}

export type VistaTableroRow = TableroRow & {
  total_proyectos: number
  proyectos_activos: number
  total_miembros: number
}

export type VistaTableroUsuarioRow = VistaTableroRow & {
  mi_rol: RolTablero | null
}

// ─── cobertura de stock (mig. 060) ───────────────────────────────────────────
// Vista: para cada producto activo, métricas de venta últimos 14 días y días
// de cobertura. Se mergea contra `productos` para enriquecer la tabla de stock.

export type CoberturaStockRow = {
  producto_id: number
  stock_actual: number
  ventas_14d: number
  promedio_diario: number
  /** stock_actual / promedio_diario, NULL si no hubo ventas. */
  dias_cobertura: number | null
  /** Array de 14 valores diarios (cantidad vendida), antiguo → reciente. */
  serie_14d: number[]
}

// ─── terminales de cobro (FASE 6) ────────────────────────────────────────────

export type TerminalRow = {
  id: number
  nombre: string
  proveedor: string
  device_id: string | null
  cuenta_id: number | null
  activo: boolean
  created_at: string
  updated_at: string
}

export type TerminalInsert = {
  id?: number
  nombre: string
  proveedor?: string
  device_id?: string | null
  cuenta_id?: number | null
  activo?: boolean
}

export type TerminalUpdate = Partial<TerminalInsert> & {
  updated_at?: string
}

// ─── cobros con terminal (intento) — blindaje MP Point (mig 128) ─────────────

export type CobroTerminalRow = {
  id: string
  orden_mp_id: string | null
  external_reference: string | null
  device_id: string | null
  turno_id: number | null
  usuario_id: string | null
  cliente_id: number | null
  monto: number
  items: Json
  pagos_previos: Json
  estado: string
  venta_id: number | null
  medio_pago: string | null
  comision_real: number | null
  iibb_real: number | null
  mp_payment_type: string | null
  mp_payment_method_id: string | null
  error: string | null
  created_at: string
  updated_at: string
}

export type CobroTerminalInsert = {
  id?: string
  orden_mp_id?: string | null
  external_reference?: string | null
  device_id?: string | null
  turno_id?: number | null
  usuario_id?: string | null
  cliente_id?: number | null
  monto: number
  items?: Json
  pagos_previos?: Json
  estado?: string
  venta_id?: number | null
  medio_pago?: string | null
  comision_real?: number | null
  iibb_real?: number | null
  mp_payment_type?: string | null
  mp_payment_method_id?: string | null
  error?: string | null
}

export type CobroTerminalUpdate = Partial<CobroTerminalInsert> & {
  updated_at?: string
}

// ─── productos ───────────────────────────────────────────────────────────────

/** Costo adicional de un producto (flete, embalaje, etc.). */
export type CostoAdicional = {
  descripcion: string
  monto: number
}

export type ProductoRow = {
  id: number
  codigo_barras: string | null
  codigo_barras_2: string | null
  codigo_interno: string | null
  nombre: string
  marca: string | null
  /** Marca normalizada (mig 177). El texto `marca` queda legacy. */
  marca_id: number | null
  categoria_id: number | null
  subcategoria: string | null
  proveedor_id: number | null
  precio_venta: number
  precio_costo: number
  stock_actual: number
  stock_minimo: number
  /** Techo del local completo (mig 207). null = sin techo definido. */
  stock_maximo: number | null
  ubicacion: string | null
  activo: boolean
  tipo: string
  unidad: string
  dimension: string
  iva_compra: number
  iva_venta: number
  margen: number
  /**
   * Precio mayorista final con IVA (mig 153). Par coherente con
   * margen_mayorista. Null = sin lista mayorista → se vende a precio_venta.
   */
  precio_mayorista: number | null
  margen_mayorista: number | null
  costos_adicionales: CostoAdicional[]
  dias_vencimiento_minimo: number | null
  venta_por_peso: boolean
  /**
   * PLU del producto en la balanza (mig 326): la etiqueta EAN-13 "20" + PLU
   * (5) + gramos (5) + verificador se resuelve por este número. Único.
   * Solo tiene sentido con venta_por_peso. NULL = no está en la balanza.
   */
  plu_balanza: number | null
  /**
   * "No tiene código de barras", marcado a mano (mig 328). Con false y un
   * codigo_barras HEX-… el producto está "pendiente de código" y la
   * recepción no lo deja recibir.
   */
  sin_codigo_barras: boolean
  visible_tienda: boolean
  controlar_stock: boolean
  no_ofrecer_ventas: boolean
  /** Alta al vuelo sin precio: visible en el POS pero bloqueado para vender. */
  pendiente_precio: boolean
  /** No puede faltar (mig 151): sugiere compra aun sin ventas recientes. */
  es_critico: boolean
  /** Reposición por SKU (mig 195). NULL = cascada proveedor → global. */
  dias_cobertura_objetivo: number | null
  dias_seguridad: number | null
  /** Piso fijo de exhibición en unidades; NULL = solo la fórmula. */
  stock_objetivo_manual: number | null
  notas: string | null
  imagen_url: string | null
  created_at: string
  updated_at: string
}

export type ProductoInsert = {
  id?: number
  codigo_barras?: string | null
  codigo_barras_2?: string | null
  codigo_interno?: string | null
  nombre: string
  marca?: string | null
  marca_id?: number | null
  categoria_id?: number | null
  subcategoria?: string | null
  proveedor_id?: number | null
  precio_venta: number
  /** El costo se guarda en costos_producto (tabla gateada), no en productos. */
  precio_costo?: number
  stock_actual?: number
  stock_minimo?: number
  stock_maximo?: number | null
  ubicacion?: string | null
  activo?: boolean
  tipo?: string
  unidad?: string
  dimension?: string | null
  iva_compra?: number
  iva_venta?: number
  margen?: number
  precio_mayorista?: number | null
  margen_mayorista?: number | null
  costos_adicionales?: CostoAdicional[]
  dias_vencimiento_minimo?: number | null
  venta_por_peso?: boolean
  /** PLU en la balanza (mig 326). */
  plu_balanza?: number | null
  /** "No tiene código de barras", marcado a mano (mig 328). */
  sin_codigo_barras?: boolean
  visible_tienda?: boolean
  controlar_stock?: boolean
  no_ofrecer_ventas?: boolean
  pendiente_precio?: boolean
  es_critico?: boolean
  /** Reposición por SKU (mig 195). null = cascada proveedor → global. */
  dias_cobertura_objetivo?: number | null
  dias_seguridad?: number | null
  stock_objetivo_manual?: number | null
  notas?: string | null
  imagen_url?: string | null
  created_at?: string
  updated_at?: string
}

export type ProductoUpdate = {
  /** Reposición por SKU (mig 195). null = cascada proveedor → global. */
  dias_cobertura_objetivo?: number | null
  dias_seguridad?: number | null
  stock_objetivo_manual?: number | null
  codigo_barras?: string | null
  codigo_barras_2?: string | null
  codigo_interno?: string | null
  nombre?: string
  marca?: string | null
  marca_id?: number | null
  categoria_id?: number | null
  subcategoria?: string | null
  proveedor_id?: number | null
  precio_venta?: number
  precio_costo?: number
  stock_actual?: number
  stock_minimo?: number
  stock_maximo?: number | null
  ubicacion?: string | null
  activo?: boolean
  tipo?: string
  unidad?: string
  dimension?: string | null
  iva_compra?: number
  iva_venta?: number
  margen?: number
  precio_mayorista?: number | null
  margen_mayorista?: number | null
  costos_adicionales?: CostoAdicional[]
  dias_vencimiento_minimo?: number | null
  venta_por_peso?: boolean
  /** PLU en la balanza (mig 326). */
  plu_balanza?: number | null
  /** "No tiene código de barras", marcado a mano (mig 328). */
  sin_codigo_barras?: boolean
  visible_tienda?: boolean
  controlar_stock?: boolean
  no_ofrecer_ventas?: boolean
  pendiente_precio?: boolean
  es_critico?: boolean
  notas?: string | null
  imagen_url?: string | null
  updated_at?: string
}

// ─── caja_turnos ─────────────────────────────────────────────────────────────

export type CajaTurnoRow = {
  id: number
  usuario_id: string
  fecha_apertura: string
  fecha_cierre: string | null
  monto_apertura: number
  monto_cierre_real: number | null
  monto_cierre_esperado: number | null
  diferencia: number | null
  estado: EstadoTurno
  novedades: string | null
  /** Quién cerró (auth.uid()): dueño o Finanzas. Null en cierres previos a la mig 218. */
  cerrado_por: string | null
  created_at: string
}

export type CajaTurnoInsert = {
  id?: number
  usuario_id: string
  fecha_apertura?: string
  fecha_cierre?: string | null
  monto_apertura: number
  monto_cierre_real?: number | null
  monto_cierre_esperado?: number | null
  diferencia?: number | null
  estado?: EstadoTurno
  novedades?: string | null
  cerrado_por?: string | null
  created_at?: string
}

export type CajaTurnoUpdate = {
  fecha_cierre?: string | null
  monto_cierre_real?: number | null
  monto_cierre_esperado?: number | null
  diferencia?: number | null
  estado?: EstadoTurno
  novedades?: string | null
  cerrado_por?: string | null
}

// ─── sangrias (retiros de caja al buzón de caja fuerte) ───────────────────────

export type EstadoSangria = 'en_buzon' | 'arqueada'

export type SangriaRow = {
  id: number
  turno_id: number | null
  usuario_id: string | null
  monto: number
  nota: string | null
  estado: EstadoSangria
  arqueo_id: number | null
  created_at: string
}

export type SangriaInsert = {
  id?: number
  turno_id?: number | null
  usuario_id?: string | null
  monto: number
  nota?: string | null
  estado?: EstadoSangria
  arqueo_id?: number | null
  created_at?: string
}

export type SangriaUpdate = {
  estado?: EstadoSangria
  arqueo_id?: number | null
  nota?: string | null
}

// ─── arqueos_tesoreria ────────────────────────────────────────────────────────

export type EstadoArqueo = 'validado' | 'con_diferencia'

export type ArqueoTesoreriaRow = {
  id: number
  usuario_id: string | null
  fecha: string
  monto_esperado: number
  monto_fisico: number
  diferencia: number
  nota_ajuste: string | null
  estado: EstadoArqueo
  created_at: string
}

export type ArqueoTesoreriaInsert = {
  id?: number
  usuario_id?: string | null
  fecha?: string
  monto_esperado?: number
  monto_fisico?: number
  diferencia?: number
  nota_ajuste?: string | null
  estado?: EstadoArqueo
  created_at?: string
}

export type ArqueoTesoreriaUpdate = {
  nota_ajuste?: string | null
  estado?: EstadoArqueo
}

// ─── remesas (depósitos de caja fuerte al banco) ─────────────────────────────

export type RemesaRow = {
  id: number
  usuario_id: string | null
  cuenta_id: number | null
  monto: number
  fecha: string
  comprobante: string | null
  nota: string | null
  movimiento_id: number | null
  created_at: string
}

export type RemesaInsert = {
  id?: number
  usuario_id?: string | null
  cuenta_id?: number | null
  monto: number
  fecha?: string
  comprobante?: string | null
  nota?: string | null
  movimiento_id?: number | null
  created_at?: string
}

export type RemesaUpdate = {
  comprobante?: string | null
  nota?: string | null
}

// ─── movimientos_caja_fuerte (ingresos/egresos manuales de la caja fuerte) ────

export type TipoMovimientoCajaFuerte = 'ingreso' | 'egreso'

export type MovimientoCajaFuerteRow = {
  id: number
  usuario_id: string | null
  tipo: TipoMovimientoCajaFuerte
  monto: number
  nota: string
  fecha: string
  created_at: string
}

export type MovimientoCajaFuerteInsert = {
  id?: number
  usuario_id?: string | null
  tipo: TipoMovimientoCajaFuerte
  monto: number
  nota: string
  fecha?: string
  created_at?: string
}

export type MovimientoCajaFuerteUpdate = {
  nota?: string
}

// ─── arqueos_boveda (conteo diario de la caja fuerte, mig 216) ──────────────

export type ArqueoBovedaRow = {
  id: number
  fecha: string
  usuario_id: string | null
  saldo_sistema: number
  contado: number
  diferencia: number
  /** Denominación → cantidad de billetes (lo que cargó el contador). */
  detalle_billetes: Json | null
  nota: string | null
  ajuste_aplicado: boolean
  movimiento_cf_id: number | null
  created_at: string
}

/** Solo lectura desde el cliente: se escribe por fn_arqueo_boveda. */
export type ArqueoBovedaInsert = never
export type ArqueoBovedaUpdate = never

// ─── ventas ──────────────────────────────────────────────────────────────────

export type VentaRow = {
  id: number
  turno_id: number
  usuario_id: string
  fecha: string
  total: number
  medio_pago: MedioPago
  estado: EstadoVenta
  created_at: string
  /** UUID generado en el cliente para idempotencia (ventas offline). */
  cliente_uuid: string | null
  /** Cliente asociado a la venta (FASE 3 — CRM). Null = venta al mostrador. */
  cliente_id: number | null
  /** 'mayorista' si algún ítem se vendió a precio mayorista (mig 153). */
  lista_precio: ListaPrecio
  /** Porción del total (con IVA) que genera débito fiscal, según el medio de pago (mig 163). */
  base_gravada: number | null
  /** IVA débito fiscal de la venta: se calcula sobre base_gravada, no sobre total (mig 163). */
  iva_debito: number | null
}

export type VentaInsert = {
  id?: number
  turno_id: number
  usuario_id: string
  fecha?: string
  total: number
  medio_pago: MedioPago
  estado?: EstadoVenta
  created_at?: string
  cliente_uuid?: string | null
  cliente_id?: number | null
  lista_precio?: ListaPrecio
  base_gravada?: number | null
  iva_debito?: number | null
}

export type VentaUpdate = {
  estado?: EstadoVenta
  total?: number
  medio_pago?: MedioPago
  cliente_id?: number | null
}

// ─── items_venta ─────────────────────────────────────────────────────────────

export type ItemVentaRow = {
  id: number
  venta_id: number
  producto_id: number
  cantidad: number
  precio_unitario: number
  subtotal: number
  /** Lista APLICADA a este ítem (mig 153): captura el fallback a minorista. */
  lista_precio: ListaPrecio
  /** Alícuota de IVA del producto al vender (mig 311). NULL en ventas viejas. */
  iva_venta: number | null
}

export type ItemVentaInsert = {
  id?: number
  venta_id: number
  producto_id: number
  cantidad: number
  precio_unitario: number
  subtotal: number
  lista_precio?: ListaPrecio
  iva_venta?: number | null
}

export type ItemVentaUpdate = {
  cantidad?: number
  precio_unitario?: number
  subtotal?: number
}

// ─── pagos_venta (split payment) ─────────────────────────────────────────────

export type PagoVentaRow = {
  id: number
  venta_id: number
  medio_pago: MedioPago
  monto: number
  created_at: string
}

export type PagoVentaInsert = {
  id?: number
  venta_id: number
  medio_pago: MedioPago
  monto: number
  created_at?: string
}

export type PagoVentaUpdate = {
  medio_pago?: MedioPago
  monto?: number
}

// ─── lotes ───────────────────────────────────────────────────────────────────

export type LoteRow = {
  id: number
  producto_id: number
  fecha_vencimiento: string
  cantidad_inicial: number
  cantidad_actual: number
  fecha_ingreso: string
  estado: EstadoLote
  pedido_origen_id: number | null
  created_at: string
}

export type LoteInsert = {
  id?: number
  producto_id: number
  fecha_vencimiento: string
  cantidad_inicial: number
  cantidad_actual?: number
  fecha_ingreso?: string
  estado?: EstadoLote
  pedido_origen_id?: number | null
  created_at?: string
}

export type LoteUpdate = {
  fecha_vencimiento?: string
  cantidad_actual?: number
  estado?: EstadoLote
  pedido_origen_id?: number | null
}

// ─── movimientos_stock ───────────────────────────────────────────────────────

export type MovimientoStockRow = {
  id: number
  producto_id: number
  tipo: TipoMovimiento
  cantidad: number
  stock_anterior: number
  stock_nuevo: number
  referencia_id: number | null
  usuario_id: string
  nota: string | null
  created_at: string
}

export type MovimientoStockInsert = {
  id?: number
  producto_id: number
  tipo: TipoMovimiento
  cantidad: number
  stock_anterior: number
  stock_nuevo: number
  referencia_id?: number | null
  usuario_id: string
  nota?: string | null
  created_at?: string
}

export type MovimientoStockUpdate = {
  nota?: string | null
}

// ─── pedidos ─────────────────────────────────────────────────────────────────

export type PedidoRow = {
  id: number
  proveedor_id: number
  usuario_id: string
  fecha_pedido: string
  fecha_entrega_esperada: string | null
  terminos_pago: string | null
  estado: EstadoPedido
  total: number
  created_at: string
  updated_at: string
}

export type PedidoInsert = {
  id?: number
  proveedor_id: number
  usuario_id: string
  fecha_pedido?: string
  fecha_entrega_esperada?: string | null
  terminos_pago?: string | null
  estado?: EstadoPedido
  total?: number
  created_at?: string
  updated_at?: string
}

export type PedidoUpdate = {
  proveedor_id?: number
  fecha_entrega_esperada?: string | null
  terminos_pago?: string | null
  estado?: EstadoPedido
  total?: number
  updated_at?: string
}

// ─── items_pedido ─────────────────────────────────────────────────────────────

export type ItemPedidoRow = {
  id: number
  pedido_id: number
  producto_id: number
  cantidad_pedida: number
  cantidad_recibida: number | null
  precio_costo: number
  subtotal: number
  cuenta_a_pagar_id: number | null
  /** Cantidad confirmada por la factura (three-way match; NULL = sin factura). Migración 131. */
  cantidad_facturada: number | null
  /** Unidades SIN CARGO confirmadas por la factura vigente del renglón (mig 325).
   *  El stock refleja cantidad_facturada + cantidad_sin_cargo; 0 sin factura. */
  cantidad_sin_cargo: number
  /** Secuencia de escaneo en la recepción (orden del papel de la factura). Migración 137. */
  orden_recepcion: number | null
  /** Lo que sugirió el motor de cobertura al armar la orden (mig 152). NULL = carga manual. */
  cantidad_sugerida: number | null
  /** Motivo opcional cuando el comprador se apartó fuerte de la sugerencia. Mig 152. */
  motivo_ajuste: string | null
}

export type ItemPedidoInsert = {
  id?: number
  pedido_id: number
  producto_id: number
  cantidad_pedida: number
  cantidad_recibida?: number | null
  precio_costo: number
  subtotal: number
  cuenta_a_pagar_id?: number | null
  cantidad_facturada?: number | null
  cantidad_sin_cargo?: number
  orden_recepcion?: number | null
  cantidad_sugerida?: number | null
  motivo_ajuste?: string | null
}

export type ItemPedidoUpdate = {
  cantidad_pedida?: number
  cantidad_recibida?: number | null
  precio_costo?: number
  subtotal?: number
  cuenta_a_pagar_id?: number | null
  cantidad_facturada?: number | null
  cantidad_sin_cargo?: number
  orden_recepcion?: number | null
  cantidad_sugerida?: number | null
  motivo_ajuste?: string | null
}

// ─── producción (recetas, órdenes) ────────────────────────────────────────────

export type EstadoOrdenProduccion = 'borrador' | 'iniciada' | 'cerrada' | 'cancelada'
export type DimensionUnidad = 'peso' | 'volumen' | 'conteo'
export type TipoProducto = 'insumo' | 'semi_elaborado' | 'elaborado' | 'reventa'

export type RecetaRow = {
  id: number
  producto_id: number
  rendimiento: number
  unidad_rendimiento: string
  vida_util_dias: number
  activa: boolean
  /** Ficha de elaboración (mig 165). Null = la UI usa el valor por defecto. */
  pasos: string | null
  conservacion: string | null
  alergenos: string | null
  ingredientes_etiqueta: string | null
  created_at: string
  updated_at: string
}

export type RecetaInsert = {
  id?: number
  producto_id: number
  rendimiento: number
  unidad_rendimiento: string
  vida_util_dias?: number
  activa?: boolean
  pasos?: string | null
  conservacion?: string | null
  alergenos?: string | null
  ingredientes_etiqueta?: string | null
  created_at?: string
  updated_at?: string
}

export type RecetaUpdate = {
  rendimiento?: number
  unidad_rendimiento?: string
  vida_util_dias?: number
  activa?: boolean
  pasos?: string | null
  conservacion?: string | null
  alergenos?: string | null
  ingredientes_etiqueta?: string | null
  updated_at?: string
}

export type RecetaIngredienteRow = {
  id: number
  receta_id: number
  insumo_id: number
  cantidad: number
  unidad: string
  merma_pct: number
  created_at: string
}

export type RecetaIngredienteInsert = {
  id?: number
  receta_id: number
  insumo_id: number
  cantidad: number
  unidad: string
  merma_pct?: number
  created_at?: string
}

export type RecetaIngredienteUpdate = {
  cantidad?: number
  unidad?: string
  merma_pct?: number
}

// ── Combos / packs (migración 112): componentes de un producto combo ──
export type ProductoComponenteRow = {
  id: number
  producto_id: number
  componente_id: number
  cantidad: number
  created_at: string
}

export type ProductoComponenteInsert = {
  id?: number
  producto_id: number
  componente_id: number
  cantidad: number
  created_at?: string
}

export type ProductoComponenteUpdate = {
  cantidad?: number
}

export type OrdenProduccionRow = {
  id: number
  producto_id: number
  receta_id: number | null
  cantidad_planificada: number
  cantidad_producida: number | null
  estado: EstadoOrdenProduccion
  lote_id: number | null
  costo_total: number
  usuario_id: string | null
  usuario_cierre: string | null
  fecha_inicio: string | null
  fecha_cierre: string | null
  nota: string | null
  created_at: string
  updated_at: string
}

export type OrdenProduccionInsert = {
  id?: number
  producto_id: number
  receta_id?: number | null
  cantidad_planificada: number
  cantidad_producida?: number | null
  estado?: EstadoOrdenProduccion
  lote_id?: number | null
  costo_total?: number
  usuario_id?: string | null
  usuario_cierre?: string | null
  fecha_inicio?: string | null
  fecha_cierre?: string | null
  nota?: string | null
  created_at?: string
  updated_at?: string
}

export type OrdenProduccionUpdate = {
  cantidad_planificada?: number
  cantidad_producida?: number | null
  estado?: EstadoOrdenProduccion
  lote_id?: number | null
  costo_total?: number
  usuario_cierre?: string | null
  fecha_inicio?: string | null
  fecha_cierre?: string | null
  nota?: string | null
  updated_at?: string
}

export type ItemOrdenProdRow = {
  id: number
  orden_id: number
  insumo_id: number
  cantidad_consumida: number
  cantidad_real: number | null
  motivo_desfasaje: string | null
  costo_unitario: number
  subtotal: number
  created_at: string
}

export type ItemOrdenProdInsert = {
  id?: number
  orden_id: number
  insumo_id: number
  cantidad_consumida: number
  cantidad_real?: number | null
  motivo_desfasaje?: string | null
  costo_unitario?: number
  subtotal?: number
  created_at?: string
}

export type ItemOrdenProdUpdate = {
  cantidad_consumida?: number
  cantidad_real?: number | null
  motivo_desfasaje?: string | null
  costo_unitario?: number
  subtotal?: number
}

export type DesfasajeProduccionRow = {
  id: number
  orden_id: number
  elaborado_id: number
  elaborado_nombre: string
  insumo_id: number
  insumo_nombre: string
  insumo_unidad: string
  teorico: number
  real_usado: number | null
  diferencia: number
  costo_unitario: number
  diferencia_costo: number
  motivo_desfasaje: string | null
  usuario_id: string | null
  usuario_cierre: string | null
  responsable_id: string | null
  fecha_cierre: string | null
}

export type PushSubscriptionRow = {
  id: number
  usuario_id: string
  endpoint: string
  p256dh: string
  auth: string
  user_agent: string | null
  created_at: string
  /** Qué avisos recibe este dispositivo (mig 297). */
  temas: TemaPush[]
}

export type TemaPush = 'produccion' | 'tareas' | 'mis_tareas' | 'inicio_tareas'

/** Avisos de atraso ya mandados al celular (mig 297); solo el servidor. */
export type TareaAvisoPushRow = {
  aviso_id: number
  enviado_at: string
  enviados: number
  fallidos: number
}

export type PushSubscriptionInsert = {
  id?: number
  usuario_id: string
  endpoint: string
  p256dh: string
  auth: string
  user_agent?: string | null
  created_at?: string
  temas?: TemaPush[]
}

export type PushSubscriptionUpdate = {
  usuario_id?: string
  endpoint?: string
  p256dh?: string
  auth?: string
  user_agent?: string | null
  temas?: TemaPush[]
}

// ─── egresos ─────────────────────────────────────────────────────────────────

export type EgresoRow = {
  id: number
  descripcion: string
  monto: number
  categoria: string
  fecha: string
  usuario_id: string
  cuenta_id: number | null
  turno_id: number | null
  created_at: string
  /** Forma de pago y n° de comprobante (mig 155): solo pagos a proveedores. */
  forma_pago: string | null
  comprobante: string | null
}

export type EgresoInsert = {
  id?: number
  descripcion: string
  monto: number
  categoria: string
  fecha?: string
  usuario_id: string
  cuenta_id?: number | null
  turno_id?: number | null
  created_at?: string
  forma_pago?: string | null
  comprobante?: string | null
}

export type EgresoUpdate = {
  descripcion?: string
  monto?: number
  categoria?: string
  fecha?: string
  cuenta_id?: number | null
  turno_id?: number | null
  forma_pago?: string | null
  comprobante?: string | null
}

// ─── tipo_cuenta / tipo_movimiento_cuenta enums ──────────────────────────────

export type TipoCuenta = 'caja' | 'banco' | 'billetera_virtual'

export type TipoMovimientoCuenta =
  | 'ingreso'
  | 'egreso'
  | 'transferencia_entrada'
  | 'transferencia_salida'
  | 'ajuste'

// ─── cuentas ─────────────────────────────────────────────────────────────────

export type CuentaRow = {
  id: number
  nombre: string
  tipo: TipoCuenta
  saldo_actual: number
  moneda: string
  banco: string | null
  numero_cuenta: string | null
  alias_cbu: string | null
  notas: string | null
  activo: boolean
  /** Retención de IIBB que aplica el agente de retención sobre cada ingreso. */
  retencion_iibb_porcentaje: number
  /** true = esta cuenta ES la caja fuerte (bóveda); a lo sumo una. El saldo lo mueve solo el circuito (arqueo/manual/remesa). */
  es_caja_fuerte: boolean
  created_at: string
  updated_at: string
}

export type CuentaInsert = {
  id?: number
  nombre: string
  tipo?: TipoCuenta
  saldo_actual?: number
  moneda?: string
  banco?: string | null
  numero_cuenta?: string | null
  alias_cbu?: string | null
  notas?: string | null
  activo?: boolean
  retencion_iibb_porcentaje?: number
  es_caja_fuerte?: boolean
  created_at?: string
  updated_at?: string
}

export type CuentaUpdate = {
  nombre?: string
  tipo?: TipoCuenta
  saldo_actual?: number
  moneda?: string
  banco?: string | null
  numero_cuenta?: string | null
  alias_cbu?: string | null
  notas?: string | null
  activo?: boolean
  retencion_iibb_porcentaje?: number
  es_caja_fuerte?: boolean
  updated_at?: string
}

// ─── movimientos_cuenta ──────────────────────────────────────────────────────

export type MovimientoCuentaRow = {
  id: number
  cuenta_id: number
  tipo: TipoMovimientoCuenta
  monto: number
  saldo_anterior: number
  saldo_nuevo: number
  descripcion: string
  categoria: string | null
  contraparte_cuenta_id: number | null
  referencia_tipo: string | null
  referencia_id: number | null
  transferencia_id: string | null
  usuario_id: string
  fecha: string
  conciliado: boolean
  fecha_conciliacion: string | null
  created_at: string
}

export type MovimientoCuentaInsert = {
  id?: number
  cuenta_id: number
  tipo: TipoMovimientoCuenta
  monto: number
  saldo_anterior: number
  saldo_nuevo: number
  descripcion: string
  categoria?: string | null
  contraparte_cuenta_id?: number | null
  referencia_tipo?: string | null
  referencia_id?: number | null
  transferencia_id?: string | null
  usuario_id: string
  fecha?: string
  created_at?: string
}

export type MovimientoCuentaUpdate = {
  descripcion?: string
  categoria?: string | null
  conciliado?: boolean
  fecha_conciliacion?: string | null
}

// ─── cuentas_a_pagar ─────────────────────────────────────────────────────────

export type CuentaAPagarRow = {
  id: number
  pedido_id: number | null
  proveedor_id: number
  monto: number
  monto_pagado: number
  fecha_vencimiento: string
  fecha_pago: string | null
  estado: EstadoCuentaPagar
  provisoria: boolean
  tiene_factura: boolean
  numero_factura: string | null
  nota: string | null
  /** Desde cuándo el proveedor debe la factura de esta recepción (marca
   *  manual, mig 343). null = no marcada. Se escribe por
   *  fn_marcar_factura_adeudada. */
  factura_adeudada_desde: string | null
  factura_adeudada_por: string | null
  factura_adeudada_nota: string | null
  created_at: string
}

export type CuentaAPagarInsert = {
  id?: number
  pedido_id: number
  proveedor_id: number
  monto: number
  fecha_vencimiento: string
  fecha_pago?: string | null
  estado?: EstadoCuentaPagar
  provisoria?: boolean
  tiene_factura?: boolean
  numero_factura?: string | null
  created_at?: string
}

export type CuentaAPagarUpdate = {
  monto?: number
  monto_pagado?: number
  fecha_vencimiento?: string
  fecha_pago?: string | null
  estado?: EstadoCuentaPagar
  provisoria?: boolean
  tiene_factura?: boolean
  numero_factura?: string | null
  nota?: string | null
}

// ─── pagos_cuenta (historial de pagos a proveedores) ─────────────────────────

export type PagoCuentaRow = {
  id: number
  cuenta_a_pagar_id: number
  cuenta_origen_id: number | null
  monto: number
  fecha: string
  nota: string | null
  usuario_id: string | null
  movimiento_id: number | null
  egreso_id: number | null
  forma_pago: string | null
  comprobante: string | null
  sobrante: number
  created_at: string
}

export type PagoCuentaInsert = {
  id?: number
  cuenta_a_pagar_id: number
  cuenta_origen_id?: number | null
  monto: number
  fecha?: string
  nota?: string | null
  usuario_id?: string | null
  movimiento_id?: number | null
  egreso_id?: number | null
  forma_pago?: string | null
  comprobante?: string | null
  sobrante?: number
  created_at?: string
}

export type PagoCuentaUpdate = Partial<PagoCuentaInsert>

// ─── pagos_programados (pagos a futuro sin ejecutar, mig 146) ────────────────

export type PagoProgramadoRow = {
  id: number
  cuenta_a_pagar_id: number
  cuenta_origen_id: number | null
  monto: number
  forma_pago: string | null
  comprobante: string | null
  nota: string | null
  fecha_programada: string
  estado: 'pendiente' | 'ejecutado' | 'cancelado'
  /** Fila de pagos_cuenta creada al ejecutar. */
  pago_id: number | null
  usuario_id: string | null
  ejecutado_at: string | null
  created_at: string
}

export type PagoProgramadoInsert = {
  id?: number
  cuenta_a_pagar_id: number
  cuenta_origen_id?: number | null
  monto: number
  forma_pago?: string | null
  comprobante?: string | null
  nota?: string | null
  fecha_programada: string
  estado?: 'pendiente' | 'ejecutado' | 'cancelado'
  pago_id?: number | null
  usuario_id?: string | null
  ejecutado_at?: string | null
  created_at?: string
}

export type PagoProgramadoUpdate = Partial<PagoProgramadoInsert>

// ─── cuotas_cuenta_pagar (plan de cuotas de una deuda, mig 148) ──────────────
// Sin columna de estado: pagada/parcial/pendiente/vencida se DERIVA repartiendo
// el aplicado de la deuda por FIFO (ver derivarCuotas en lib/queries/finanzas.ts).

export type CuotaCuentaPagarRow = {
  id: number
  cuenta_a_pagar_id: number
  numero: number
  monto: number
  fecha_vencimiento: string
  usuario_id: string | null
  created_at: string
}

export type CuotaCuentaPagarInsert = {
  id?: number
  cuenta_a_pagar_id: number
  numero: number
  monto: number
  fecha_vencimiento: string
  usuario_id?: string | null
  created_at?: string
}

export type CuotaCuentaPagarUpdate = Partial<CuotaCuentaPagarInsert>

// ─── periodos_contables (cierre de mes) ──────────────────────────────────────

export type EstadoPeriodo = 'abierto' | 'cerrado'

export type PeriodoContableRow = {
  id: number
  anio: number
  mes: number
  estado: EstadoPeriodo
  fecha_cierre: string | null
  usuario_cierre: string | null
}

export type PeriodoContableInsert = {
  id?: number
  anio: number
  mes: number
  estado?: EstadoPeriodo
  fecha_cierre?: string | null
  usuario_cierre?: string | null
}

export type PeriodoContableUpdate = {
  estado?: EstadoPeriodo
  fecha_cierre?: string | null
  usuario_cierre?: string | null
}

// ─── auditoria ────────────────────────────────────────────────────────────────

export type AuditoriaRow = {
  id: number
  usuario_id: string | null
  accion: string
  entidad: string | null
  entidad_id: number | null
  detalle: Json | null
  ip: string | null
  created_at: string
}

export type AuditoriaInsert = {
  id?: number
  usuario_id?: string | null
  accion: string
  entidad?: string | null
  entidad_id?: number | null
  detalle?: Json | null
  ip?: string | null
  created_at?: string
}

export type AuditoriaUpdate = {
  detalle?: Json | null
}

// ─── costos_producto (precio de costo gateado por RLS) ───────────────────────

export type CostoProductoRow = {
  producto_id: number
  precio_costo: number
  updated_at: string
}

export type CostoProductoInsert = {
  producto_id: number
  precio_costo?: number
  updated_at?: string
}

export type CostoProductoUpdate = {
  precio_costo?: number
  updated_at?: string
}

// ─── proveedor_producto (catálogo N:M) ───────────────────────────────────────

export type ProveedorProductoRow = {
  id: number
  proveedor_id: number
  producto_id: number
  costo: number
  codigo_proveedor: string | null
  es_principal: boolean
  /** Unidades por bulto del proveedor (caja x6 = 6, mig 151). null = suelto. */
  multiplo_compra: number | null
  created_at: string
  updated_at: string
}

export type ProveedorProductoInsert = {
  id?: number
  proveedor_id: number
  producto_id: number
  costo?: number
  codigo_proveedor?: string | null
  es_principal?: boolean
  multiplo_compra?: number | null
  created_at?: string
  updated_at?: string
}

export type ProveedorProductoUpdate = {
  costo?: number
  codigo_proveedor?: string | null
  es_principal?: boolean
  multiplo_compra?: number | null
  updated_at?: string
}

// ─── historial_costos ────────────────────────────────────────────────────────

export type OrigenVariacionCosto = 'recepcion' | 'factura'

export type HistorialCostoRow = {
  id: number
  producto_id: number
  proveedor_id: number | null
  costo_anterior: number
  costo_nuevo: number
  variacion_pct: number
  origen: OrigenVariacionCosto
  pedido_id: number | null
  usuario_id: string | null
  created_at: string
}

export type HistorialCostoInsert = {
  id?: number
  producto_id: number
  proveedor_id?: number | null
  costo_anterior?: number
  costo_nuevo?: number
  variacion_pct?: number
  origen?: OrigenVariacionCosto
  pedido_id?: number | null
  usuario_id?: string | null
  created_at?: string
}

export type HistorialCostoUpdate = {
  variacion_pct?: number
}

// ─── pedido_comprobantes (imágenes de factura/remito del pedido) ──────────────

export type PedidoComprobanteRow = {
  id: number
  pedido_id: number
  storage_path: string
  usuario_id: string | null
  created_at: string
}

export type PedidoComprobanteInsert = {
  id?: number
  pedido_id: number
  storage_path: string
  usuario_id?: string | null
  created_at?: string
}

export type PedidoComprobanteUpdate = Partial<PedidoComprobanteInsert>

// ─── sugerencias_producto (demanda de mostrador) ──────────────────────────────

export type SugerenciaProductoRow = {
  id: number
  texto: string
  nota: string | null
  estado: EstadoSugerencia
  proveedor_id: number | null
  producto_id: number | null
  usuario_id: string | null
  created_at: string
  updated_at: string
}

export type SugerenciaProductoInsert = {
  id?: number
  texto: string
  nota?: string | null
  estado?: EstadoSugerencia
  proveedor_id?: number | null
  producto_id?: number | null
  usuario_id?: string | null
  created_at?: string
  updated_at?: string
}

export type SugerenciaProductoUpdate = Partial<SugerenciaProductoInsert>

// ─── config_compras (singleton) ──────────────────────────────────────────────

export type ConfigComprasRow = {
  id: number
  umbral_variacion_costo: number
  exige_factura: boolean
  /** Defaults de reposición por cobertura (mig 151). */
  dias_cobertura_objetivo_default: number
  dias_seguridad_default: number
  frecuencia_reposicion_default: number
  /** Umbral fijo de sobrestock en días; null = 2 × cobertura objetivo. */
  umbral_sobrestock_dias: number | null
  /** Tope de la corrección por quiebres (mig 195). 1 = sin corrección. */
  factor_maximo_correccion_quiebre: number
  /** Días sin stock desde los que un quebrado sin ventas se vuelve a pedir (mig 197). */
  dias_quiebre_reposicion_minimo: number
}

export type ConfigComprasInsert = {
  id?: number
  umbral_variacion_costo?: number
  exige_factura?: boolean
  dias_cobertura_objetivo_default?: number
  dias_seguridad_default?: number
  frecuencia_reposicion_default?: number
  umbral_sobrestock_dias?: number | null
  factor_maximo_correccion_quiebre?: number
  dias_quiebre_reposicion_minimo?: number
}

export type ConfigComprasUpdate = {
  dias_quiebre_reposicion_minimo?: number
  umbral_variacion_costo?: number
  exige_factura?: boolean
  dias_cobertura_objetivo_default?: number
  dias_seguridad_default?: number
  frecuencia_reposicion_default?: number
  umbral_sobrestock_dias?: number | null
  factor_maximo_correccion_quiebre?: number
}

// ─── config_ventas (singleton) ───────────────────────────────────────────────

export type ConfigVentasRow = {
  id: number
  permitir_venta_sin_stock: boolean
}

export type ConfigVentasInsert = {
  id?: number
  permitir_venta_sin_stock?: boolean
}

export type ConfigVentasUpdate = {
  permitir_venta_sin_stock?: boolean
}

// ─── config_fiscal (singleton) ───────────────────────────────────────────────

export type ConfigFiscalRow = {
  id: number
  cuit: string
  razon_social: string
  condicion_iva: string
  iibb_jurisdiccion: string
  iibb_alicuota: number
  iva_alicuota_general: number
  iva_dia_vencimiento: number
  iibb_dia_vencimiento: number
  actividad: string
  /** Imp. créditos y débitos, % sobre el total (1.20 = 1.2% completo). Mig 108. */
  impuesto_deb_cred_alicuota: number
  /** Múltiplo del redondeo comercial del precio, en pesos (ej: 50). Mig 108. */
  redondeo_multiplo: number
  updated_at: string
}

export type ConfigFiscalInsert = {
  id?: number
  cuit?: string
  razon_social?: string
  condicion_iva?: string
  iibb_jurisdiccion?: string
  iibb_alicuota?: number
  iva_alicuota_general?: number
  iva_dia_vencimiento?: number
  iibb_dia_vencimiento?: number
  actividad?: string
  impuesto_deb_cred_alicuota?: number
  redondeo_multiplo?: number
  updated_at?: string
}

export type ConfigFiscalUpdate = Partial<Omit<ConfigFiscalInsert, 'id'>>

// ─── medios_pago (dinámicos) ─────────────────────────────────────────────────

export type MedioPagoRow = {
  id: number
  codigo: string
  nombre: string
  icono: string
  /** Aparece en el modal de cobro normal del POS. */
  activo: boolean
  /** Aparece como forma de pago al cobrar con la terminal Point. */
  disponible_terminal: boolean
  /** MP Point payment_method.type — ej: credit_card, debit_card, account_money. */
  mp_payment_type: string | null
  /** MP Point payment_method.id — ej: visa, master, mercadopago_cc. NULL = wildcard. */
  mp_payment_method_id: string | null
  /** Canal del cobro: 'point' (tarjeta física) o 'qr' (QR en pantalla). NULL = cualquier canal. */
  mp_channel: 'point' | 'qr' | null
  orden: number
  comision_porcentaje: number
  /** % de IIBB que se retiene en este medio (ej: 0 en transferencia). NULL = usa el de la cuenta destino (mig 351). */
  retencion_iibb_porcentaje: number | null
  dias_acreditacion: number
  cuenta_id: number | null
  /** false = el medio NO acredita cuenta al vender (efectivo: entra a la bóveda recién con el arqueo). El trigger de DB lo fuerza para 'efectivo'. */
  acredita_en_venta: boolean
  /** false = lo cobrado con este medio NO genera IVA débito fiscal; se declara aparte, a mano (mig 163). */
  genera_iva_venta: boolean
  protegido: boolean
  created_at: string
  updated_at: string
}

export type MedioPagoInsert = {
  id?: number
  codigo: string
  nombre: string
  icono?: string
  activo?: boolean
  disponible_terminal?: boolean
  mp_payment_type?: string | null
  mp_payment_method_id?: string | null
  mp_channel?: 'point' | 'qr' | null
  orden?: number
  comision_porcentaje?: number
  retencion_iibb_porcentaje?: number | null
  dias_acreditacion?: number
  cuenta_id?: number | null
  acredita_en_venta?: boolean
  genera_iva_venta?: boolean
  protegido?: boolean
  created_at?: string
  updated_at?: string
}

export type MedioPagoUpdate = {
  codigo?: string
  nombre?: string
  icono?: string
  activo?: boolean
  disponible_terminal?: boolean
  mp_payment_type?: string | null
  mp_payment_method_id?: string | null
  mp_channel?: 'point' | 'qr' | null
  orden?: number
  comision_porcentaje?: number
  retencion_iibb_porcentaje?: number | null
  dias_acreditacion?: number
  cuenta_id?: number | null
  acredita_en_venta?: boolean
  genera_iva_venta?: boolean
  protegido?: boolean
  updated_at?: string
}

// ─── notas_credito ────────────────────────────────────────────────────────────

export type EstadoNotaCredito = 'activa' | 'usada' | 'anulada'

export type NotaCreditoRow = {
  id: number
  codigo: string
  cliente_id: number | null
  devolucion_id: number | null
  monto_original: number
  saldo_disponible: number
  estado: EstadoNotaCredito
  fecha_emision: string
  created_at: string
}

export type NotaCreditoInsert = {
  id?: number
  codigo: string
  cliente_id?: number | null
  devolucion_id?: number | null
  monto_original: number
  saldo_disponible: number
  estado?: EstadoNotaCredito
  fecha_emision?: string
  created_at?: string
}

export type NotaCreditoUpdate = {
  saldo_disponible?: number
  estado?: EstadoNotaCredito
}

// ─── devoluciones ─────────────────────────────────────────────────────────────

export type TipoReembolso = 'efectivo' | 'nota_credito' | 'tarjeta'

export type DevolucionRow = {
  id: number
  venta_id: number | null
  turno_id: number | null
  usuario_id: string | null
  motivo: string | null
  tipo_reembolso: TipoReembolso
  total_devuelto: number
  cliente_id: number | null
  nota_credito_id: number | null
  egreso_id: number | null
  created_at: string
}

export type DevolucionInsert = {
  id?: number
  venta_id?: number | null
  turno_id?: number | null
  usuario_id?: string | null
  motivo?: string | null
  tipo_reembolso: TipoReembolso
  total_devuelto?: number
  cliente_id?: number | null
  nota_credito_id?: number | null
  egreso_id?: number | null
  created_at?: string
}

export type DevolucionUpdate = {
  motivo?: string | null
  nota_credito_id?: number | null
  egreso_id?: number | null
}

export type DestinoItemDevolucion = 'stock' | 'merma'

export type ItemDevolucionRow = {
  id: number
  devolucion_id: number
  item_venta_id: number | null
  producto_id: number | null
  cantidad: number
  precio_unitario: number
  subtotal: number
  destino: DestinoItemDevolucion
}

export type ItemDevolucionInsert = {
  id?: number
  devolucion_id: number
  item_venta_id?: number | null
  producto_id?: number | null
  cantidad: number
  precio_unitario: number
  subtotal: number
  destino?: DestinoItemDevolucion
}

export type ItemDevolucionUpdate = {
  destino?: DestinoItemDevolucion
}

// ─── extractos_bancarios (conciliación) ──────────────────────────────────────

export type ExtractoBancarioRow = {
  id: number
  cuenta_id: number | null
  usuario_id: string | null
  nombre_archivo: string | null
  lineas_total: number
  lineas_conciliadas: number
  lineas_anomalia: number
  monto_conciliado: number
  created_at: string
}

export type ExtractoBancarioInsert = {
  id?: number
  cuenta_id?: number | null
  usuario_id?: string | null
  nombre_archivo?: string | null
  lineas_total?: number
  lineas_conciliadas?: number
  lineas_anomalia?: number
  monto_conciliado?: number
  created_at?: string
}

export type ExtractoBancarioUpdate = {
  lineas_total?: number
  lineas_conciliadas?: number
  lineas_anomalia?: number
  monto_conciliado?: number
}

export type EstadoLineaExtracto = 'conciliada' | 'anomalia' | 'ignorada'

export type LineaExtractoRow = {
  id: number
  extracto_id: number
  fecha: string | null
  descripcion: string | null
  monto: number
  id_externo: string | null
  estado: EstadoLineaExtracto
  match_tipo: string | null
  match_id: number | null
  created_at: string
}

export type LineaExtractoInsert = {
  id?: number
  extracto_id: number
  fecha?: string | null
  descripcion?: string | null
  monto: number
  id_externo?: string | null
  estado?: EstadoLineaExtracto
  match_tipo?: string | null
  match_id?: number | null
  created_at?: string
}

export type LineaExtractoUpdate = {
  estado?: EstadoLineaExtracto
  match_tipo?: string | null
  match_id?: number | null
}

// ─── acreditaciones (cuentas por cobrar / clearing) ──────────────────────────

export type EstadoAcreditacion = 'pendiente' | 'acreditada' | 'cancelada'

export type AcreditacionRow = {
  id: number
  venta_id: number | null
  pago_venta_id: number | null
  medio_pago: string
  cuenta_id: number | null
  monto_bruto: number
  comision_pct: number
  comision_monto: number
  monto_neto: number
  fecha_venta: string
  fecha_estimada: string
  fecha_real: string | null
  estado: EstadoAcreditacion
  movimiento_id: number | null
  usuario_id: string | null
  created_at: string
  updated_at: string
}

export type AcreditacionInsert = {
  id?: number
  venta_id?: number | null
  pago_venta_id?: number | null
  medio_pago: string
  cuenta_id?: number | null
  monto_bruto: number
  comision_pct?: number
  comision_monto?: number
  monto_neto: number
  fecha_venta?: string
  fecha_estimada: string
  fecha_real?: string | null
  estado?: EstadoAcreditacion
  movimiento_id?: number | null
  usuario_id?: string | null
  created_at?: string
  updated_at?: string
}

export type AcreditacionUpdate = {
  estado?: EstadoAcreditacion
  fecha_real?: string | null
  movimiento_id?: number | null
  comision_pct?: number
  comision_monto?: number
  monto_neto?: number
  updated_at?: string
}

// ─── ajustes_stock ───────────────────────────────────────────────────────────

export type AjusteStockRow = {
  id: number
  usuario_id: string | null
  fecha: string
  razon: string
  razon_detalle: string | null
  total_costo: number
  cantidad_items: number
  created_at: string
}

export type AjusteStockInsert = {
  id?: number
  usuario_id?: string | null
  fecha?: string
  razon?: string
  razon_detalle?: string | null
  total_costo?: number
  cantidad_items?: number
  created_at?: string
}

export type AjusteStockUpdate = {
  razon?: string
  razon_detalle?: string | null
  total_costo?: number
  cantidad_items?: number
}

export type ItemAjusteStockRow = {
  id: number
  ajuste_id: number
  producto_id: number
  tipo: string
  cantidad: number
  stock_anterior: number
  stock_final: number
  costo_unitario: number
  subtotal: number
}

export type ItemAjusteStockInsert = {
  id?: number
  ajuste_id: number
  producto_id: number
  tipo: string
  cantidad: number
  stock_anterior: number
  stock_final: number
  costo_unitario?: number
  subtotal?: number
}

export type ItemAjusteStockUpdate = {
  cantidad?: number
  stock_final?: number
  subtotal?: number
}

// ─── conteos ─────────────────────────────────────────────────────────────────

export type EstadoConteo = 'pendiente' | 'contado' | 'aprobado'

export type ConteoRow = {
  id: number
  nombre: string
  usuario_asignado: string | null
  usuario_creador: string | null
  usuario_aprobador: string | null
  estado: EstadoConteo
  fecha_creacion: string
  fecha_conteo: string | null
  fecha_aprobacion: string | null
  created_at: string
}

export type ConteoInsert = {
  id?: number
  nombre: string
  usuario_asignado?: string | null
  usuario_creador?: string | null
  usuario_aprobador?: string | null
  estado?: EstadoConteo
  fecha_creacion?: string
  fecha_conteo?: string | null
  fecha_aprobacion?: string | null
  created_at?: string
}

export type ConteoUpdate = {
  nombre?: string
  usuario_asignado?: string | null
  usuario_aprobador?: string | null
  estado?: EstadoConteo
  fecha_conteo?: string | null
  fecha_aprobacion?: string | null
}

export type ConteoItemRow = {
  id: number
  conteo_id: number
  producto_id: number
  stock_sistema: number
  cantidad_contada: number | null
  contado: boolean
}

export type ConteoItemInsert = {
  id?: number
  conteo_id: number
  producto_id: number
  stock_sistema?: number
  cantidad_contada?: number | null
  contado?: boolean
}

export type ConteoItemUpdate = {
  cantidad_contada?: number | null
  contado?: boolean
}

// ─── roles ───────────────────────────────────────────────────────────────────

export type RolRow = {
  id: number
  codigo: string
  nombre: string
  permisos: string[]
  es_sistema: boolean
  created_at: string
  updated_at: string
}

export type RolInsert = {
  id?: number
  codigo: string
  nombre: string
  permisos?: string[]
  es_sistema?: boolean
  created_at?: string
  updated_at?: string
}

export type RolUpdate = {
  codigo?: string
  nombre?: string
  permisos?: string[]
  updated_at?: string
}

// ─── etiquetas_pendientes ────────────────────────────────────────────────────

export type EtiquetaPendienteRow = {
  id: number
  producto_id: number
  precio: number
  precio_anterior: number | null
  fecha: string
}

export type EtiquetaPendienteInsert = {
  id?: number
  producto_id: number
  precio: number
  precio_anterior?: number | null
  fecha?: string
}

export type EtiquetaPendienteUpdate = {
  precio?: number
  precio_anterior?: number | null
  fecha?: string
}

// ─── facturas_compra ─────────────────────────────────────────────────────────

export type FacturaCompraRow = {
  id: number
  cuenta_id: number | null
  pedido_id: number | null
  proveedor_id: number | null
  /** Fecha de EMISIÓN del comprobante (define el período fiscal). */
  fecha: string
  neto: number
  iva_total: number
  total: number
  afecta_precio_venta: boolean
  usuario_id: string | null
  /** Letra del comprobante AFIP: 'A' | 'B' | 'C' | 'M' | 'E'. */
  tipo_comprobante: string | null
  punto_venta: string | null
  numero_comprobante: string | null
  cae: string | null
  cuit_proveedor: string | null
  percepcion_iva: number
  percepcion_iibb: number
  percepcion_otros: number
  gastos_no_debitables: number
  /** Ajuste (+/−) para que el total dé exacto como el papel (mig 146). */
  redondeo: number
  /** Compra directa (pagada al instante, sin orden de compra). */
  es_directa: boolean
  /** Egreso del pago (para poder anular). */
  egreso_id: number | null
  /** Compra directa ya revisada por el administrativo. */
  controlada: boolean
  /** Factura validada por administración (paso "A validar" → "A pagar", mig 303). */
  validada: boolean
  validada_por: string | null
  validada_at: string | null
  /** Neto facturado − neto recibido al validar; NULL sin orden o sin validar (mig 303). */
  diferencia_recepcion: number | null
  /** Renglones con cantidad facturada ≠ recibida (incluye extras); NULL sin orden o sin validar. */
  renglones_diferentes: number | null
  created_at: string
  updated_at: string
}

export type FacturaCompraInsert = {
  id?: number
  cuenta_id?: number | null
  pedido_id?: number | null
  proveedor_id?: number | null
  fecha?: string
  neto?: number
  iva_total?: number
  total?: number
  afecta_precio_venta?: boolean
  usuario_id?: string | null
  tipo_comprobante?: string | null
  punto_venta?: string | null
  numero_comprobante?: string | null
  cae?: string | null
  cuit_proveedor?: string | null
  percepcion_iva?: number
  percepcion_iibb?: number
  percepcion_otros?: number
  gastos_no_debitables?: number
  redondeo?: number
  es_directa?: boolean
  egreso_id?: number | null
  controlada?: boolean
  validada?: boolean
  validada_por?: string | null
  validada_at?: string | null
  diferencia_recepcion?: number | null
  renglones_diferentes?: number | null
  created_at?: string
  updated_at?: string
}

export type FacturaCompraUpdate = Partial<FacturaCompraInsert>

export type ItemFacturaCompraRow = {
  id: number
  factura_id: number
  producto_id: number | null
  /** Descripción libre para líneas sin producto (gasto sin stock). */
  descripcion: string | null
  cantidad: number
  costo_sin_iva: number
  descuento_porcentaje: number
  iva_compra_porcentaje: number
  costo_con_iva: number
  margen_porcentaje: number
  iva_venta_porcentaje: number
  precio_sin_iva: number
  precio_con_iva: number
  /** Unidades que ESTA línea metió al stock por sí sola (renglones extra sin
   *  fila en items_pedido, mig 166). Los de la orden reconcilian por
   *  items_pedido.cantidad_facturada y quedan en 0. */
  cantidad_stock_aplicada: number
  /** Unidades SIN CARGO del renglón (mig 325): entran a stock junto con
   *  `cantidad` pero no suman al neto, al IVA ni al costo. `cantidad` sigue
   *  siendo SOLO lo pagado. */
  cantidad_sin_cargo: number
}

export type ItemFacturaCompraInsert = {
  id?: number
  factura_id: number
  producto_id?: number | null
  descripcion?: string | null
  cantidad?: number
  costo_sin_iva?: number
  descuento_porcentaje?: number
  iva_compra_porcentaje?: number
  costo_con_iva?: number
  margen_porcentaje?: number
  iva_venta_porcentaje?: number
  precio_sin_iva?: number
  precio_con_iva?: number
  cantidad_stock_aplicada?: number
  cantidad_sin_cargo?: number
}

export type ItemFacturaCompraUpdate = Partial<ItemFacturaCompraInsert>

// ─── plan_cuentas (contabilidad) ─────────────────────────────────────────────

export type TipoCuentaContable =
  | 'activo'
  | 'pasivo'
  | 'patrimonio'
  | 'ingreso'
  | 'egreso'

export type PlanCuentaRow = {
  id: number
  codigo: string
  nombre: string
  tipo: TipoCuentaContable
  imputable: boolean
  activo: boolean
  created_at: string
  updated_at: string
}

export type PlanCuentaInsert = {
  id?: number
  codigo: string
  nombre: string
  tipo: TipoCuentaContable
  imputable?: boolean
  activo?: boolean
  created_at?: string
  updated_at?: string
}

export type PlanCuentaUpdate = {
  codigo?: string
  nombre?: string
  tipo?: TipoCuentaContable
  imputable?: boolean
  activo?: boolean
  updated_at?: string
}

// ─── asientos contables ──────────────────────────────────────────────────────

export type AsientoRow = {
  id: number
  fecha: string
  descripcion: string
  tipo: string
  origen: string | null
  referencia_id: number | null
  usuario_id: string | null
  anulado: boolean
  created_at: string
}

export type AsientoInsert = {
  id?: number
  fecha?: string
  descripcion: string
  tipo?: string
  origen?: string | null
  referencia_id?: number | null
  usuario_id?: string | null
  anulado?: boolean
  created_at?: string
}

export type AsientoUpdate = {
  fecha?: string
  descripcion?: string
  anulado?: boolean
}

export type AsientoItemRow = {
  id: number
  asiento_id: number
  cuenta_id: number
  debe: number
  haber: number
  orden: number
}

export type AsientoItemInsert = {
  id?: number
  asiento_id: number
  cuenta_id: number
  debe?: number
  haber?: number
  orden?: number
}

export type AsientoItemUpdate = {
  debe?: number
  haber?: number
  orden?: number
}

// ─── activos_fijos ───────────────────────────────────────────────────────────

export type ActivoFijoRow = {
  id: number
  nombre: string
  descripcion: string | null
  fecha_adquisicion: string
  valor_origen: number
  vida_util_meses: number
  valor_residual: number
  estado: string
  fecha_baja: string | null
  usuario_id: string | null
  created_at: string
}

export type ActivoFijoInsert = {
  id?: number
  nombre: string
  descripcion?: string | null
  fecha_adquisicion?: string
  valor_origen?: number
  vida_util_meses?: number
  valor_residual?: number
  estado?: string
  fecha_baja?: string | null
  usuario_id?: string | null
  created_at?: string
}

export type ActivoFijoUpdate = {
  nombre?: string
  descripcion?: string | null
  estado?: string
  fecha_baja?: string | null
}

// ─── pedidos_tienda (e-commerce) ──────────────────────────────────────────────

export type EstadoPedidoTienda =
  | 'pendiente'
  | 'confirmado'
  | 'preparando'
  | 'listo'
  | 'entregado'
  | 'cancelado'

export type MetodoEntrega = 'retiro' | 'delivery'

export type PedidoTiendaRow = {
  id: number
  codigo: string
  estado: EstadoPedidoTienda
  metodo_entrega: MetodoEntrega
  cliente_nombre: string
  cliente_telefono: string
  cliente_email: string | null
  cliente_direccion: string | null
  cliente_notas: string | null
  total: number
  cantidad_items: number
  created_at: string
  updated_at: string
}

export type PedidoTiendaInsert = {
  id?: number
  codigo: string
  estado?: EstadoPedidoTienda
  metodo_entrega?: MetodoEntrega
  cliente_nombre: string
  cliente_telefono: string
  cliente_email?: string | null
  cliente_direccion?: string | null
  cliente_notas?: string | null
  total?: number
  cantidad_items?: number
}

export type PedidoTiendaUpdate = {
  estado?: EstadoPedidoTienda
  metodo_entrega?: MetodoEntrega
  cliente_nombre?: string
  cliente_telefono?: string
  cliente_email?: string | null
  cliente_direccion?: string | null
  cliente_notas?: string | null
  total?: number
  cantidad_items?: number
  updated_at?: string
}

export type ItemPedidoTiendaRow = {
  id: number
  pedido_id: number
  producto_id: number
  nombre: string
  precio_unitario: number
  cantidad: number
  subtotal: number
  created_at: string
}

export type ItemPedidoTiendaInsert = {
  id?: number
  pedido_id: number
  producto_id: number
  nombre: string
  precio_unitario: number
  cantidad?: number
  subtotal: number
}

export type ItemPedidoTiendaUpdate = {
  cantidad?: number
  subtotal?: number
}

// ─── Conteo físico por zonas (migración 098) ─────────────────────────────────

export type EstadoConteoSesion = 'abierta' | 'en_revision' | 'cerrada'
export type EstadoConteoZona = 'pendiente' | 'en_curso' | 'cerrada'

/**
 * Tipo de tarea de conteo (mig 222).
 * `area`  = se cuenta lo que se ve en un lugar; el total suma con otras áreas.
 * `lista` = se cuenta el total del producto en todo el local (exclusivo).
 */
export type TipoConteoZona = 'area' | 'lista'

/** Clase ABC para armar tareas. `N` = sin ventas en los últimos 30 días. */
export type ClaseConteo = 'A' | 'B' | 'C' | 'N'

/**
 * Filtro con el que se arma la lista de una tarea (fn_conteo_alcance, mig 223).
 * Entre criterios es Y; dentro de cada uno es O.
 */
export type CriteriosConteo = {
  ubicacion_ids?: number[]
  proveedor_ids?: number[]
  categoria_ids?: number[]
  marca_ids?: number[]
  clases_abc?: ClaseConteo[]
  /** Códigos de `reglas_alerta`: productos con una alerta viva de esas reglas. */
  reglas_alerta?: string[]
  /** Productos que el mapa todavía no tiene ubicados. */
  sin_ubicar?: boolean
}

export type ConteoSesionRow = {
  id: number
  nombre: string
  estado: EstadoConteoSesion
  abierta_por: string
  cerrada_por: string | null
  ts_apertura: string
  ts_cierre: string | null
  umbral_pesos: number
  sync_confirmado: boolean
  notas: string | null
  created_at: string
}

export type ConteoSesionInsert = {
  id?: number
  nombre: string
  estado?: EstadoConteoSesion
  abierta_por: string
  cerrada_por?: string | null
  ts_apertura?: string
  ts_cierre?: string | null
  umbral_pesos?: number
  sync_confirmado?: boolean
  notas?: string | null
  created_at?: string
}

export type ConteoSesionUpdate = {
  nombre?: string
  estado?: EstadoConteoSesion
  cerrada_por?: string | null
  ts_cierre?: string | null
  umbral_pesos?: number
  sync_confirmado?: boolean
  notas?: string | null
}

export type ConteoSnapshotRow = {
  sesion_id: number
  producto_id: number
  stock_teorico: number
  ts_snapshot: string
}

export type ConteoSnapshotInsert = {
  sesion_id: number
  producto_id: number
  stock_teorico: number
  ts_snapshot?: string
}

export type ConteoSnapshotUpdate = {
  stock_teorico?: number
  ts_snapshot?: string
}

export type ConteoZonaRow = {
  id: number
  sesion_id: number
  nombre: string
  responsable_user_id: string | null
  reconteo_user_id: string | null
  estado: EstadoConteoZona
  ts_inicio: string | null
  ts_fin: string | null
  orden: number
  /** Nodo del árbol físico anclado a la zona (mig 175). NULL = sin anclar. */
  ubicacion_id: number | null
  /** Mig 222. Las zonas anteriores quedan como `area`. */
  tipo: TipoConteoZona
  /** Mig 222. NULL = zona libre: sin lista, se escanea lo que haya. */
  criterios: CriteriosConteo | null
  created_at: string
}

export type ConteoZonaInsert = {
  id?: number
  sesion_id: number
  nombre: string
  responsable_user_id?: string | null
  reconteo_user_id?: string | null
  estado?: EstadoConteoZona
  ts_inicio?: string | null
  ts_fin?: string | null
  orden?: number
  ubicacion_id?: number | null
  tipo?: TipoConteoZona
  criterios?: CriteriosConteo | null
  created_at?: string
}

export type ConteoZonaUpdate = {
  nombre?: string
  responsable_user_id?: string | null
  reconteo_user_id?: string | null
  estado?: EstadoConteoZona
  ts_inicio?: string | null
  ts_fin?: string | null
  orden?: number
  ubicacion_id?: number | null
  tipo?: TipoConteoZona
  criterios?: CriteriosConteo | null
}

/** Lista de productos de una tarea de conteo, en orden de recorrido (mig 222). */
export type ConteoZonaProductoRow = {
  zona_id: number
  producto_id: number
  orden: number
  /** Dónde está según el mapa ("Salón › Góndola 3 · Depósito"). */
  donde: string | null
  /** Nodos del mapa que la tarea cubre para este producto. */
  ubicacion_ids: number[]
}

export type ConteoZonaProductoInsert = {
  zona_id: number
  producto_id: number
  orden?: number
  donde?: string | null
  ubicacion_ids?: number[]
}

export type ConteoZonaProductoUpdate = {
  orden?: number
  donde?: string | null
  ubicacion_ids?: number[]
}

/** Fila de fn_conteo_alcance (mig 223). No trae stock: el conteo es ciego. */
export type ConteoAlcanceRow = {
  producto_id: number
  nombre: string
  codigo_barras: string | null
  venta_por_peso: boolean
  clase_abc: ClaseConteo
  donde: string | null
  ubicacion_ids: number[]
  /** Dónde más vive, fuera del área pedida. NULL si no aplica. */
  otros: string | null
  orden: number
}

/** Una tarea pedida, con lo que le toca (fn_conteo_crear_tareas, mig 224). */
export type ConteoTareaResultado = {
  /** Posición en el arreglo de tareas que se mandó. */
  indice: number
  nombre: string
  tipo: TipoConteoZona
  /** true = zona libre, sin lista. */
  libre: boolean
  /** Productos que cumplen el criterio. */
  en_criterio: number
  /** Los que quedan para esta tarea. */
  productos: number
  /** Los que ya son de otra tarea de la sesión. */
  ya_asignados: number
  /**
   * Mig 329. Los que quedaron afuera por haberse contado hace poco
   * (`excluir_dias`). Ausente en una base sin la 329.
   */
  recientes?: number
  /** Mig 329. Los que quedaron afuera por la cantidad pedida por persona. */
  sin_asignar?: number
  /** De los que quedan, cuántos viven también fuera del área de la tarea. */
  con_otros_lugares: number
  /** En cuántas tareas se reparte (una por persona). 0 = quedó sin productos. */
  partes: number
  por_parte: number[]
}

/** Resultado de fn_conteo_previsualizar_tareas (mig 225). */
export type ConteoVistaPrevia = {
  tareas: ConteoTareaResultado[]
  /** Día del snapshot del que sale la clase ABC. NULL = todavía no hay. */
  fecha_abc: string | null
}

/** Fila de fn_conteo_avance (mig 227). */
export type ConteoAvanceRow = {
  zona_id: number
  en_lista: number
  contados: number
  /** De los contados, los que están en la lista de la tarea. */
  contados_lista: number
}

/**
 * Fila de fn_conteo_cobertura (mig 228): un lugar donde vive un producto ya
 * contado en otra área, y que quedó sin contar.
 * `sin_tarea`  = nadie tiene ese lugar en su tarea.
 * `sin_contar` = estaba en la tarea `tarea`, que cerró sin cargarlo.
 */
export type ConteoCoberturaRow = {
  producto_id: number
  nombre: string
  ubicacion_id: number
  ubicacion: string
  motivo: 'sin_tarea' | 'sin_contar'
  tarea: string | null
}

export type ConteoDetalleRow = {
  id: number
  zona_id: number
  producto_id: number
  cantidad_contada: number
  contado_por: string
  ts: string
  es_reconteo: boolean
  reconteo_pedido: boolean
  observacion: string | null
  created_at: string
}

export type ConteoDetalleInsert = {
  id?: number
  zona_id: number
  producto_id: number
  cantidad_contada: number
  contado_por: string
  ts?: string
  es_reconteo?: boolean
  reconteo_pedido?: boolean
  observacion?: string | null
  created_at?: string
}

export type ConteoDetalleUpdate = {
  cantidad_contada?: number
  contado_por?: string
  ts?: string
  reconteo_pedido?: boolean
  observacion?: string | null
}

/** Fila del reporte de diferencias (fn_conteo_diferencias). */
export type ConteoDiferenciaRow = {
  producto_id: number
  nombre: string
  codigo_barras: string | null
  stock_teorico: number
  ventas_rango: number
  ingresos_rango: number
  otros_rango: number
  teorico_esperado: number
  total_contado: number | null
  diferencia: number | null
  costo_unitario: number
  diferencia_pesos: number | null
  relevante: boolean
  reconteo_pendiente: boolean
  observaciones: string[]
  /** true = las cantidades de la fila están en kg (migración 150). */
  venta_por_peso: boolean
}

/** Resumen que devuelve fn_cerrar_sesion_conteo. */
export type ResumenCierreConteo = {
  productos_ajustados: number
  faltante_unidades: number
  faltante_pesos: number
  sobrante_unidades: number
  sobrante_pesos: number
}

// ─── marcas (mig 177) ────────────────────────────────────────────────────────

export type MarcaRow = {
  id: number
  nombre: string
  created_at: string
}

export type MarcaInsert = {
  id?: number
  nombre: string
  created_at?: string
}

export type MarcaUpdate = {
  nombre?: string
}

// ─── ubicaciones (árbol físico del local, mig 170) ───────────────────────────

export type TipoUbicacion =
  | 'sucursal'
  | 'sector'
  | 'gondola'
  | 'modulo'
  | 'estante'

/** Qué mueble es la ubicación (mig 199). heladera y freezer = frío. */
export type TipoMueble =
  | 'gondola'
  | 'isla'
  | 'heladera'
  | 'freezer'
  | 'mostrador'
  | 'exhibidor'
  | 'estanteria'
  | 'mesa'

export type UbicacionRow = {
  id: number
  parent_id: number | null
  tipo: TipoUbicacion
  nombre: string
  /** Código corto para etiqueta física / QR (ej. G03-M2-E1). */
  codigo: string | null
  orden: number
  activo: boolean
  notas: string | null
  /** Mig 199: mueble, categoría esperada, marca exclusiva y responsable. */
  tipo_mueble: TipoMueble | null
  categoria_id: number | null
  marca_exclusiva_id: number | null
  responsable_id: string | null
  created_at: string
  updated_at: string
}

export type UbicacionInsert = {
  id?: number
  parent_id?: number | null
  tipo: TipoUbicacion
  nombre: string
  codigo?: string | null
  orden?: number
  activo?: boolean
  notas?: string | null
  tipo_mueble?: TipoMueble | null
  categoria_id?: number | null
  marca_exclusiva_id?: number | null
  responsable_id?: string | null
}

export type UbicacionUpdate = {
  tipo_mueble?: TipoMueble | null
  categoria_id?: number | null
  marca_exclusiva_id?: number | null
  responsable_id?: string | null
  parent_id?: number | null
  tipo?: TipoUbicacion
  nombre?: string
  codigo?: string | null
  orden?: number
  activo?: boolean
  notas?: string | null
}

// ─── producto_ubicacion (N:M producto ↔ ubicación, mig 170) ──────────────────

export type ProductoUbicacionRow = {
  id: number
  producto_id: number
  ubicacion_id: number
  /** La ubicación "de venta": a esta se atribuye el análisis por góndola. */
  es_principal: boolean
  /** Posición dentro del estante (izquierda→derecha). */
  orden: number
  capacidad: number | null
  notas: string | null
  created_at: string
  updated_at: string
}

export type ProductoUbicacionInsert = {
  id?: number
  producto_id: number
  ubicacion_id: number
  es_principal?: boolean
  orden?: number
  capacidad?: number | null
  notas?: string | null
}

export type ProductoUbicacionUpdate = {
  ubicacion_id?: number
  es_principal?: boolean
  orden?: number
  capacidad?: number | null
  notas?: string | null
}

// ─── conteo_parcial (borrador de conteo por ubicación, mig 207) ──────────────
// Lo contado de un producto en UNA ubicación mientras se esperan las demás.
// NO es stock por ubicación: se vacía al consolidar y caduca a las 24 hs.

export type ConteoParcialRow = {
  id: number
  producto_id: number
  ubicacion_id: number
  cantidad: number
  usuario_id: string | null
  created_at: string
}

export type ConteoParcialInsert = {
  id?: number
  producto_id: number
  ubicacion_id: number
  cantidad: number
  usuario_id?: string | null
}

export type ConteoParcialUpdate = {
  cantidad?: number
  usuario_id?: string | null
}

/** Una ubicación dentro del resultado de un conteo. */
export type UbicacionBreve = { id: number; nombre: string }

/** Fila de fn_conteos_parciales_abiertos: un conteo a medias. */
export type ConteoParcialAbiertoRow = {
  producto_id: number
  producto_nombre: string
  venta_por_peso: boolean
  contado: number
  contadas: { id: number; nombre: string; cantidad: number }[]
  faltan: UbicacionBreve[]
  desde: string
}

/** Fila del jsonb que devuelve fn_guardar_conteo_ubicacion. */
export type ResultadoConteoUbicacion = {
  producto_id: number
  total: number
  /** false = falta contarlo en otra ubicación; el stock no se tocó. */
  completo: boolean
  ajustado: boolean
  /** true = se quiso cerrar algo cuyo parcial ya no existe: no se tocó nada. */
  sin_datos?: boolean
  diferencia: number
  faltan: UbicacionBreve[]
}

// ─── costos_item_venta / costos_item_devolucion (mig 171) ────────────────────
// Costo congelado al momento de la operación. Gateadas por RLS 'costos':
// sin permiso, el select devuelve 0 filas. Fila ausente = costo desconocido
// en ese momento (venta pre-171 o sin costo cargado) — tratar como
// estimación, nunca como 0. Escriben solo las RPCs (sin Insert/Update aptos
// para el cliente, pero se declaran para que supabase-js no colapse a never).

export type CostoItemVentaRow = {
  item_venta_id: number
  costo_unitario: number
}

export type CostoItemVentaInsert = {
  item_venta_id: number
  costo_unitario: number
}

export type CostoItemVentaUpdate = {
  costo_unitario?: number
}

export type CostoItemDevolucionRow = {
  item_devolucion_id: number
  costo_unitario: number
}

export type CostoItemDevolucionInsert = {
  item_devolucion_id: number
  costo_unitario: number
}

export type CostoItemDevolucionUpdate = {
  costo_unitario?: number
}

// ─── quiebres_stock (mig 172) ────────────────────────────────────────────────

export type QuiebreStockRow = {
  id: number
  producto_id: number
  inicio_at: string
  /** NULL = quiebre activo. */
  fin_at: string | null
  mov_inicio_id: number | null
  mov_fin_id: number | null
  /** ESTIMACIÓN congelada al cierre (velocity 30d previa × días). */
  venta_perdida_unid: number | null
  venta_perdida_pesos: number | null
  created_at: string
}

export type QuiebreStockInsert = {
  id?: number
  producto_id: number
  inicio_at: string
  fin_at?: string | null
  mov_inicio_id?: number | null
  mov_fin_id?: number | null
  venta_perdida_unid?: number | null
  venta_perdida_pesos?: number | null
}

export type QuiebreStockUpdate = {
  fin_at?: string | null
  mov_fin_id?: number | null
  venta_perdida_unid?: number | null
  venta_perdida_pesos?: number | null
}

/** Fila de fn_quiebres (mig 173): evento + producto + estimación al vuelo. */
export type QuiebreConProducto = {
  id: number
  producto_id: number
  nombre: string
  codigo_barras: string | null
  venta_por_peso: boolean
  inicio_at: string
  fin_at: string | null
  abierto: boolean
  duracion_horas: number
  venta_perdida_unid: number | null
  venta_perdida_pesos: number | null
}

/**
 * Fila de fn_resumen_skus (mig 178): la tabla-madre del análisis por SKU.
 * Las columnas de costo/margen vienen NULL sin el permiso 'costos'.
 */
export type ResumenSkuRow = {
  producto_id: number
  nombre: string
  codigo_barras: string | null
  venta_por_peso: boolean
  activo: boolean
  es_critico: boolean
  marca: string | null
  categoria: string | null
  proveedor: string | null
  gondola: string | null
  stock_actual: number
  stock_minimo: number
  unidades_vendidas: number
  unidades_via_combo: number
  ingresos: number
  venta_diaria: number
  dias_cobertura: number | null
  ultima_venta: string | null
  ultima_compra: string | null
  dias_sin_venta: number | null
  clase_abc: string | null
  quiebres_periodo: number
  venta_perdida_pesos: number
  precio_venta: number
  costo_actual: number | null
  /** Netos de IVA y de devoluciones desde la mig 314 (margen_pct sobre ingresos_netos). */
  costo_ventas: number | null
  margen_pesos: number | null
  margen_pct: number | null
  stock_valorizado: number | null
  costo_estimado: boolean
  /** Mig 314. `null` = la migración todavía no corrió (sin gate de costos). */
  ingresos_netos: number | null
  iva_ventas: number | null
  devoluciones: number | null
}

/** Fila de fn_metricas_agrupadas (mig 180): el negocio por una dimensión. */
export type MetricaAgrupadaRow = {
  clave: string
  skus: number
  skus_con_venta: number
  skus_sin_movimiento: number
  ingresos: number
  participacion_ingresos: number | null
  /** Netos de IVA y de devoluciones desde la mig 315 (margen_pct sobre ingresos_netos). */
  costo_ventas: number | null
  margen_pesos: number | null
  margen_pct: number | null
  participacion_margen: number | null
  stock_valorizado: number | null
  dias_inventario: number | null
  quiebres: number
  venta_perdida_pesos: number
  costo_estimado: boolean
  /** Mig 315. `null` = la migración todavía no corrió (sin gate de costos). */
  ingresos_netos: number | null
  iva_ventas: number | null
  devoluciones: number | null
}

/** Fila de fn_mapa_nodo_skus (mig 194): el último escalón del drill-down. */
export type MapaSkuRow = {
  producto_id: number
  nombre: string
  codigo_barras: string | null
  venta_por_peso: boolean
  ubicacion_id: number
  ubicacion_nombre: string
  stock_actual: number
  unidades_vendidas: number
  ingresos: number
  /** Netos de IVA y de devoluciones desde la mig 319. */
  margen_pesos: number | null
  margen_pct: number | null
  stock_valorizado: number | null
  dias_cobertura: number | null
  dias_sin_venta: number | null
  clase_abc: string | null
  quiebres_periodo: number
  alertas_criticas: number
  alertas_atencion: number
  /** Mig 319. `null` = la migración todavía no corrió. */
  ingresos_netos: number | null
}

// ─── Alertas (Fase F, migs 183-189) ──────────────────────────────────────────
// reglas_alerta se lee con RLS 'alertas'; alertas y alertas_evaluaciones solo
// por RPC (fn_alertas / fn_resumen_alertas), porque el detalle trae costos.

export type SeveridadAlerta = 'critico' | 'atencion' | 'oportunidad' | 'informativo'
export type EstadoAlerta = 'abierta' | 'en_curso' | 'pospuesta' | 'resuelta'

export type ReglaAlertaRow = {
  codigo: string
  nombre: string
  descripcion: string
  severidad: SeveridadAlerta
  activa: boolean
  parametros: Json
  orden: number
  updated_by: string | null
  updated_at: string
}

export type ReglaAlertaInsert = {
  codigo: string
  nombre: string
  descripcion: string
  severidad: SeveridadAlerta
  activa?: boolean
  parametros?: Json
  orden?: number
  updated_by?: string | null
  updated_at?: string
}

export type ReglaAlertaUpdate = Partial<ReglaAlertaInsert>

export type AlertaRow = {
  id: number
  regla_codigo: string
  severidad: SeveridadAlerta
  dedupe_key: string
  entidad_tipo: 'producto' | 'lote'
  entidad_id: number
  producto_id: number | null
  grupo: string | null
  titulo: string
  detalle: Json
  impacto: number | null
  estado: EstadoAlerta
  detectada_at: string
  ultima_deteccion_at: string
  decision: 'tarea' | 'posponer' | null
  decidida_por: string | null
  decidida_at: string | null
  nota_decision: string | null
  pospuesta_hasta: string | null
  tarea_id: number | null
  resuelta_at: string | null
  resolucion: 'condicion_superada' | 'regla_desactivada' | null
}

export type AlertaInsert = Omit<Partial<AlertaRow>, 'id'> & {
  regla_codigo: string
  severidad: SeveridadAlerta
  dedupe_key: string
  entidad_tipo: 'producto' | 'lote'
  entidad_id: number
  titulo: string
}

export type AlertaUpdate = Partial<AlertaInsert>

/** Fila de fn_alertas (mig 187): alerta + regla + decisión + tarea. */
export type AlertaListadoRow = {
  id: number
  regla_codigo: string
  regla_nombre: string
  severidad: SeveridadAlerta
  entidad_tipo: 'producto' | 'lote'
  entidad_id: number
  producto_id: number | null
  grupo: string | null
  titulo: string
  detalle: Json
  impacto: number | null
  estado: EstadoAlerta
  detectada_at: string
  ultima_deteccion_at: string
  decision: 'tarea' | 'posponer' | null
  decidida_por_nombre: string | null
  decidida_at: string | null
  nota_decision: string | null
  pospuesta_hasta: string | null
  tarea_id: number | null
  tarea_titulo: string | null
  tarea_estado: string | null
  tarea_responsable: string | null
  tarea_fecha_limite: string | null
  tarea_completada_at: string | null
  resuelta_at: string | null
  resolucion: 'condicion_superada' | 'regla_desactivada' | null
}

// ─── metricas_sku_diarias (snapshot diario, mig 173) ─────────────────────────
// Gateada por RLS 'costos'. Derivados que NO se guardan: margen = ingresos −
// costo_ventas · valor stock = stock_fin_dia × costo_unitario.

export type MetricaSkuDiariaRow = {
  fecha: string
  producto_id: number
  unidades_vendidas: number
  unidades_via_combo: number
  ingresos: number
  costo_ventas: number
  stock_fin_dia: number
  costo_unitario: number
  precio_venta: number
  clase_abc: string | null
  gondola_id: number | null
  /** true = costo actual retro-aplicado (backfill / ítems sin satélite). */
  costo_estimado: boolean
}

export type MetricaSkuDiariaInsert = {
  fecha: string
  producto_id: number
  unidades_vendidas?: number
  unidades_via_combo?: number
  ingresos?: number
  costo_ventas?: number
  stock_fin_dia?: number
  costo_unitario?: number
  precio_venta?: number
  clase_abc?: string | null
  gondola_id?: number | null
  costo_estimado?: boolean
}

export type MetricaSkuDiariaUpdate = {
  unidades_vendidas?: number
  unidades_via_combo?: number
  ingresos?: number
  costo_ventas?: number
  stock_fin_dia?: number
  costo_unitario?: number
  precio_venta?: number
  clase_abc?: string | null
  gondola_id?: number | null
  costo_estimado?: boolean
}

// ─── Tipo Database (compatible con el cliente de Supabase) ───────────────────

export interface Database {
  __InternalSupabase: {
    PostgrestVersion: '12'
  }
  public: {
    Tables: {
      usuarios: {
        Row: UsuarioRow
        Insert: UsuarioInsert
        Update: UsuarioUpdate
        Relationships: []
      }
      categorias: {
        Row: CategoriaRow
        Insert: CategoriaInsert
        Update: CategoriaUpdate
        Relationships: []
      }
      proveedores: {
        Row: ProveedorRow
        Insert: ProveedorInsert
        Update: ProveedorUpdate
        Relationships: []
      }
      proveedor_producto: {
        Row: ProveedorProductoRow
        Insert: ProveedorProductoInsert
        Update: ProveedorProductoUpdate
        Relationships: []
      }
      costos_producto: {
        Row: CostoProductoRow
        Insert: CostoProductoInsert
        Update: CostoProductoUpdate
        Relationships: []
      }
      periodos_contables: {
        Row: PeriodoContableRow
        Insert: PeriodoContableInsert
        Update: PeriodoContableUpdate
        Relationships: []
      }
      auditoria: {
        Row: AuditoriaRow
        Insert: AuditoriaInsert
        Update: AuditoriaUpdate
        Relationships: []
      }
      historial_costos: {
        Row: HistorialCostoRow
        Insert: HistorialCostoInsert
        Update: HistorialCostoUpdate
        Relationships: []
      }
      recetas: {
        Row: RecetaRow
        Insert: RecetaInsert
        Update: RecetaUpdate
        Relationships: []
      }
      receta_ingredientes: {
        Row: RecetaIngredienteRow
        Insert: RecetaIngredienteInsert
        Update: RecetaIngredienteUpdate
        Relationships: []
      }
      producto_componentes: {
        Row: ProductoComponenteRow
        Insert: ProductoComponenteInsert
        Update: ProductoComponenteUpdate
        Relationships: []
      }
      ordenes_produccion: {
        Row: OrdenProduccionRow
        Insert: OrdenProduccionInsert
        Update: OrdenProduccionUpdate
        Relationships: []
      }
      items_orden_prod: {
        Row: ItemOrdenProdRow
        Insert: ItemOrdenProdInsert
        Update: ItemOrdenProdUpdate
        Relationships: []
      }
      push_subscriptions: {
        Row: PushSubscriptionRow
        Insert: PushSubscriptionInsert
        Update: PushSubscriptionUpdate
        Relationships: []
      }
      config_compras: {
        Row: ConfigComprasRow
        Insert: ConfigComprasInsert
        Update: ConfigComprasUpdate
        Relationships: []
      }
      config_ventas: {
        Row: ConfigVentasRow
        Insert: ConfigVentasInsert
        Update: ConfigVentasUpdate
        Relationships: []
      }
      pedido_comprobantes: {
        Row: PedidoComprobanteRow
        Insert: PedidoComprobanteInsert
        Update: PedidoComprobanteUpdate
        Relationships: []
      }
      sugerencias_producto: {
        Row: SugerenciaProductoRow
        Insert: SugerenciaProductoInsert
        Update: SugerenciaProductoUpdate
        Relationships: []
      }
      config_fiscal: {
        Row: ConfigFiscalRow
        Insert: ConfigFiscalInsert
        Update: ConfigFiscalUpdate
        Relationships: []
      }
      pagos_cuenta: {
        Row: PagoCuentaRow
        Insert: PagoCuentaInsert
        Update: PagoCuentaUpdate
        Relationships: []
      }
      pagos_programados: {
        Row: PagoProgramadoRow
        Insert: PagoProgramadoInsert
        Update: PagoProgramadoUpdate
        Relationships: []
      }
      cuotas_cuenta_pagar: {
        Row: CuotaCuentaPagarRow
        Insert: CuotaCuentaPagarInsert
        Update: CuotaCuentaPagarUpdate
        Relationships: []
      }
      clientes: {
        Row: ClienteRow
        Insert: ClienteInsert
        Update: ClienteUpdate
        Relationships: []
      }
      tipologias_incidencia: {
        Row: TipologiaIncidenciaRow
        Insert: Partial<TipologiaIncidenciaRow> & { codigo: string; nombre: string }
        Update: Partial<TipologiaIncidenciaRow>
        Relationships: []
      }
      incidencias: {
        Row: IncidenciaRow
        Insert: IncidenciaInsert
        Update: Partial<IncidenciaRow>
        Relationships: []
      }
      sanciones: {
        Row: SancionRow
        Insert: SancionInsert
        Update: Partial<SancionRow>
        Relationships: []
      }
      sancion_incidencias: {
        Row: SancionIncidenciaRow
        Insert: SancionIncidenciaRow
        Update: Partial<SancionIncidenciaRow>
        Relationships: []
      }
      pases_turno: {
        Row: PaseTurnoRow
        Insert: PaseTurnoInsert
        Update: Partial<PaseTurnoRow>
        Relationships: []
      }
      empleados: {
        Row: EmpleadoRow
        Insert: EmpleadoInsert
        Update: EmpleadoUpdate
        Relationships: []
      }
      empleado_sueldo: {
        Row: EmpleadoSueldoRow
        Insert: Partial<EmpleadoSueldoRow>
        Update: Partial<EmpleadoSueldoRow>
        Relationships: []
      }
      empleado_documentos: {
        Row: EmpleadoDocumentoRow
        Insert: EmpleadoDocumentoInsert
        Update: Partial<EmpleadoDocumentoInsert>
        Relationships: []
      }
      rrhh_config: {
        Row: RrhhConfigRow
        Insert: Partial<RrhhConfigRow>
        Update: Partial<RrhhConfigRow>
        Relationships: []
      }
      turnos_plantilla: {
        Row: TurnoPlantillaRow
        Insert: Partial<TurnoPlantillaRow>
        Update: Partial<TurnoPlantillaRow>
        Relationships: []
      }
      dotacion_requerida: {
        Row: DotacionRequeridaRow
        Insert: DotacionRequeridaInsert
        Update: Partial<DotacionRequeridaInsert>
        Relationships: []
      }
      patrones_cronograma: {
        Row: PatronCronogramaRow
        Insert: PatronCronogramaInsert
        Update: Partial<PatronCronogramaRow>
        Relationships: []
      }
      patron_cronograma_miembros: {
        Row: PatronMiembroRow
        Insert: PatronMiembroRow
        Update: Partial<PatronMiembroRow>
        Relationships: []
      }
      horarios_asignados: {
        Row: HorarioAsignadoRow
        Insert: HorarioAsignadoInsert
        Update: Partial<HorarioAsignadoInsert>
        Relationships: []
      }
      fichajes: {
        Row: FichajeRow
        Insert: Partial<FichajeRow>
        Update: Partial<FichajeRow>
        Relationships: []
      }
      asistencia_diaria: {
        Row: AsistenciaDiariaRow
        Insert: Partial<AsistenciaDiariaRow>
        Update: Partial<AsistenciaDiariaRow>
        Relationships: []
      }
      importaciones_fichajes: {
        Row: ImportacionFichajesRow
        Insert: ImportacionFichajesInsert
        Update: Partial<ImportacionFichajesInsert>
        Relationships: []
      }
      tareas_recurrentes: {
        Row: TareaRecurrenteRow
        Insert: TareaRecurrenteInsert
        Update: Partial<TareaRecurrenteInsert>
        Relationships: []
      }
      tareas_turno: {
        Row: TareaTurnoRow
        Insert: TareaTurnoInsert
        Update: Partial<TareaTurnoInsert>
        Relationships: []
      }
      tareas_eventos: {
        Row: TareaEventoRow
        Insert: never
        Update: never
        Relationships: []
      }
      tareas_pedidos: {
        Row: TareaPedidoRow
        Insert: never
        Update: never
        Relationships: []
      }
      notificaciones_push: {
        Row: {
          id: number
          created_at: string
          tipo: 'tarea_urgente' | 'tarea_inicio'
          tema: 'mis_tareas' | 'inicio_tareas'
          usuario_id: string
          tarea_turno_id: string
          titulo: string
          cuerpo: string
          url: string
          enviado_at: string | null
          enviados: number | null
          fallidos: number | null
        }
        Insert: never
        Update: { enviado_at?: string | null; enviados?: number | null; fallidos?: number | null }
        Relationships: []
      }
      tareas_avisos_push: {
        Row: TareaAvisoPushRow
        Insert: { aviso_id: number; enviados?: number; fallidos?: number }
        Update: never
        Relationships: []
      }
      tareas_avisos: {
        Row: TareaAvisoRow
        Insert: never
        Update: never
        Relationships: []
      }
      tareas_resumenes: {
        Row: TareaResumenRow
        Insert: never
        Update: never
        Relationships: []
      }
      tareas_recurrentes_asignados: {
        Row: TareaRecurrenteAsignadoRow
        Insert: TareaRecurrenteAsignadoRow
        Update: Partial<TareaRecurrenteAsignadoRow>
        Relationships: [
          {
            foreignKeyName: 'tareas_recurrentes_asignados_plantilla_id_fkey'
            columns: ['plantilla_id']
            isOneToOne: false
            referencedRelation: 'tareas_recurrentes'
            referencedColumns: ['id']
          },
        ]
      }
      tareas_turno_participantes: {
        Row: TareaTurnoParticipanteRow
        Insert: TareaTurnoParticipanteRow
        Update: Partial<TareaTurnoParticipanteRow>
        Relationships: [
          {
            foreignKeyName: 'tareas_turno_participantes_tarea_id_fkey'
            columns: ['tarea_id']
            isOneToOne: false
            referencedRelation: 'tareas_turno'
            referencedColumns: ['id']
          },
        ]
      }
      novedades_empleado: {
        Row: NovedadEmpleadoRow
        Insert: NovedadEmpleadoInsert
        Update: Partial<NovedadEmpleadoInsert>
        Relationships: []
      }
      liquidaciones: {
        Row: LiquidacionRow
        Insert: Partial<LiquidacionRow>
        Update: Partial<LiquidacionRow>
        Relationships: []
      }
      recibos_sueldo: {
        Row: ReciboSueldoRow
        Insert: Partial<ReciboSueldoRow>
        Update: Partial<ReciboSueldoRow>
        Relationships: []
      }
      cuenta_corriente_empleado: {
        Row: CuentaCorrienteEmpleadoRow
        Insert: CuentaCorrienteEmpleadoInsert
        Update: Partial<CuentaCorrienteEmpleadoRow>
        Relationships: []
      }
      cuenta_corriente_cliente: {
        Row: CuentaCorrienteClienteRow
        Insert: CuentaCorrienteClienteInsert
        Update: Partial<CuentaCorrienteClienteRow>
        Relationships: []
      }
      limite_credito: {
        Row: LimiteCreditoRow
        Insert: LimiteCreditoInsert
        Update: Partial<LimiteCreditoRow>
        Relationships: []
      }
      liquidacion_lote: {
        Row: LiquidacionLoteRow
        Insert: Partial<LiquidacionLoteRow>
        Update: Partial<LiquidacionLoteRow>
        Relationships: []
      }
      liquidacion_recibo: {
        Row: LiquidacionReciboRow
        Insert: Partial<LiquidacionReciboRow>
        Update: Partial<LiquidacionReciboRow>
        Relationships: []
      }
      liquidacion_renglon: {
        Row: LiquidacionRenglonRow
        Insert: Partial<LiquidacionRenglonRow>
        Update: Partial<LiquidacionRenglonRow>
        Relationships: []
      }
      feriados: {
        Row: FeriadoRow
        Insert: FeriadoInsert
        Update: Partial<FeriadoInsert>
        Relationships: []
      }
      evaluacion_desempeno: {
        Row: EvaluacionDesempenoRow
        Insert: EvaluacionDesempenoInsert
        Update: Partial<EvaluacionDesempenoRow>
        Relationships: []
      }
      proyectos: {
        Row: ProyectoRow
        Insert: ProyectoInsert
        Update: ProyectoUpdate
        Relationships: []
      }
      tableros: {
        Row: TableroRow
        Insert: TableroInsert
        Update: TableroUpdate
        Relationships: []
      }
      tablero_miembros: {
        Row: TableroMiembroRow
        Insert: TableroMiembroInsert
        Update: Partial<TableroMiembroRow>
        Relationships: []
      }
      tareas: {
        Row: TareaRow
        Insert: TareaInsert
        Update: TareaUpdate
        Relationships: []
      }
      subtareas: {
        Row: SubtareaRow
        Insert: SubtareaInsert
        Update: SubtareaUpdate
        Relationships: []
      }
      terminales: {
        Row: TerminalRow
        Insert: TerminalInsert
        Update: TerminalUpdate
        Relationships: []
      }
      cobros_terminal: {
        Row: CobroTerminalRow
        Insert: CobroTerminalInsert
        Update: CobroTerminalUpdate
        Relationships: [
          {
            foreignKeyName: 'cobros_terminal_turno_id_fkey'
            columns: ['turno_id']
            referencedRelation: 'caja_turnos'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'cobros_terminal_venta_id_fkey'
            columns: ['venta_id']
            referencedRelation: 'ventas'
            referencedColumns: ['id']
          },
        ]
      }
      productos: {
        Row: ProductoRow
        Insert: ProductoInsert
        Update: ProductoUpdate
        Relationships: [
          {
            foreignKeyName: 'productos_categoria_id_fkey'
            columns: ['categoria_id']
            referencedRelation: 'categorias'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'productos_proveedor_id_fkey'
            columns: ['proveedor_id']
            referencedRelation: 'proveedores'
            referencedColumns: ['id']
          },
        ]
      }
      sangrias: {
        Row: SangriaRow
        Insert: SangriaInsert
        Update: SangriaUpdate
        Relationships: []
      }
      arqueos_tesoreria: {
        Row: ArqueoTesoreriaRow
        Insert: ArqueoTesoreriaInsert
        Update: ArqueoTesoreriaUpdate
        Relationships: []
      }
      remesas: {
        Row: RemesaRow
        Insert: RemesaInsert
        Update: RemesaUpdate
        Relationships: []
      }
      movimientos_caja_fuerte: {
        Row: MovimientoCajaFuerteRow
        Insert: MovimientoCajaFuerteInsert
        Update: MovimientoCajaFuerteUpdate
        Relationships: []
      }
      arqueos_boveda: {
        Row: ArqueoBovedaRow
        Insert: ArqueoBovedaInsert
        Update: ArqueoBovedaUpdate
        Relationships: []
      }
      acreditaciones: {
        Row: AcreditacionRow
        Insert: AcreditacionInsert
        Update: AcreditacionUpdate
        Relationships: []
      }
      notas_credito: {
        Row: NotaCreditoRow
        Insert: NotaCreditoInsert
        Update: NotaCreditoUpdate
        Relationships: []
      }
      devoluciones: {
        Row: DevolucionRow
        Insert: DevolucionInsert
        Update: DevolucionUpdate
        Relationships: []
      }
      items_devolucion: {
        Row: ItemDevolucionRow
        Insert: ItemDevolucionInsert
        Update: ItemDevolucionUpdate
        Relationships: []
      }
      extractos_bancarios: {
        Row: ExtractoBancarioRow
        Insert: ExtractoBancarioInsert
        Update: ExtractoBancarioUpdate
        Relationships: []
      }
      lineas_extracto: {
        Row: LineaExtractoRow
        Insert: LineaExtractoInsert
        Update: LineaExtractoUpdate
        Relationships: []
      }
      caja_turnos: {
        Row: CajaTurnoRow
        Insert: CajaTurnoInsert
        Update: CajaTurnoUpdate
        Relationships: []
      }
      ventas: {
        Row: VentaRow
        Insert: VentaInsert
        Update: VentaUpdate
        Relationships: []
      }
      items_venta: {
        Row: ItemVentaRow
        Insert: ItemVentaInsert
        Update: ItemVentaUpdate
        Relationships: []
      }
      pagos_venta: {
        Row: PagoVentaRow
        Insert: PagoVentaInsert
        Update: PagoVentaUpdate
        Relationships: [
          {
            foreignKeyName: 'pagos_venta_venta_id_fkey'
            columns: ['venta_id']
            referencedRelation: 'ventas'
            referencedColumns: ['id']
          },
        ]
      }
      lotes: {
        Row: LoteRow
        Insert: LoteInsert
        Update: LoteUpdate
        Relationships: []
      }
      movimientos_stock: {
        Row: MovimientoStockRow
        Insert: MovimientoStockInsert
        Update: MovimientoStockUpdate
        Relationships: []
      }
      pedidos: {
        Row: PedidoRow
        Insert: PedidoInsert
        Update: PedidoUpdate
        Relationships: []
      }
      /** Una fila por entrega recibida o cierre de parcial (mig 347). Solo lectura: escriben los RPC. */
      recepciones_pedido: {
        Row: {
          id: number
          pedido_id: number
          usuario_id: string | null
          tipo: 'entrega' | 'cierre'
          observaciones: string | null
          created_at: string
        }
        Insert: never
        Update: never
        Relationships: [
          {
            foreignKeyName: 'recepciones_pedido_pedido_id_fkey'
            columns: ['pedido_id']
            isOneToOne: false
            referencedRelation: 'pedidos'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'recepciones_pedido_usuario_id_fkey'
            columns: ['usuario_id']
            isOneToOne: false
            referencedRelation: 'usuarios'
            referencedColumns: ['id']
          },
        ]
      }
      items_pedido: {
        Row: ItemPedidoRow
        Insert: ItemPedidoInsert
        Update: ItemPedidoUpdate
        Relationships: []
      }
      egresos: {
        Row: EgresoRow
        Insert: EgresoInsert
        Update: EgresoUpdate
        Relationships: []
      }
      cuentas_a_pagar: {
        Row: CuentaAPagarRow
        Insert: CuentaAPagarInsert
        Update: CuentaAPagarUpdate
        Relationships: []
      }
      cuentas: {
        Row: CuentaRow
        Insert: CuentaInsert
        Update: CuentaUpdate
        Relationships: []
      }
      movimientos_cuenta: {
        Row: MovimientoCuentaRow
        Insert: MovimientoCuentaInsert
        Update: MovimientoCuentaUpdate
        Relationships: [
          {
            foreignKeyName: 'movimientos_cuenta_cuenta_id_fkey'
            columns: ['cuenta_id']
            referencedRelation: 'cuentas'
            referencedColumns: ['id']
          },
        ]
      }
      medios_pago: {
        Row: MedioPagoRow
        Insert: MedioPagoInsert
        Update: MedioPagoUpdate
        Relationships: [
          {
            foreignKeyName: 'medios_pago_cuenta_id_fkey'
            columns: ['cuenta_id']
            referencedRelation: 'cuentas'
            referencedColumns: ['id']
          },
        ]
      }
      ajustes_stock: {
        Row: AjusteStockRow
        Insert: AjusteStockInsert
        Update: AjusteStockUpdate
        Relationships: []
      }
      items_ajuste_stock: {
        Row: ItemAjusteStockRow
        Insert: ItemAjusteStockInsert
        Update: ItemAjusteStockUpdate
        Relationships: [
          {
            foreignKeyName: 'items_ajuste_stock_ajuste_id_fkey'
            columns: ['ajuste_id']
            referencedRelation: 'ajustes_stock'
            referencedColumns: ['id']
          },
        ]
      }
      conteos: {
        Row: ConteoRow
        Insert: ConteoInsert
        Update: ConteoUpdate
        Relationships: []
      }
      conteos_items: {
        Row: ConteoItemRow
        Insert: ConteoItemInsert
        Update: ConteoItemUpdate
        Relationships: [
          {
            foreignKeyName: 'conteos_items_conteo_id_fkey'
            columns: ['conteo_id']
            referencedRelation: 'conteos'
            referencedColumns: ['id']
          },
        ]
      }
      conteo_sesiones: {
        Row: ConteoSesionRow
        Insert: ConteoSesionInsert
        Update: ConteoSesionUpdate
        Relationships: []
      }
      conteo_snapshot: {
        Row: ConteoSnapshotRow
        Insert: ConteoSnapshotInsert
        Update: ConteoSnapshotUpdate
        Relationships: [
          {
            foreignKeyName: 'conteo_snapshot_sesion_id_fkey'
            columns: ['sesion_id']
            referencedRelation: 'conteo_sesiones'
            referencedColumns: ['id']
          },
        ]
      }
      conteo_zonas: {
        Row: ConteoZonaRow
        Insert: ConteoZonaInsert
        Update: ConteoZonaUpdate
        Relationships: [
          {
            foreignKeyName: 'conteo_zonas_sesion_id_fkey'
            columns: ['sesion_id']
            referencedRelation: 'conteo_sesiones'
            referencedColumns: ['id']
          },
        ]
      }
      conteo_zona_productos: {
        Row: ConteoZonaProductoRow
        Insert: ConteoZonaProductoInsert
        Update: ConteoZonaProductoUpdate
        Relationships: [
          {
            foreignKeyName: 'conteo_zona_productos_zona_id_fkey'
            columns: ['zona_id']
            referencedRelation: 'conteo_zonas'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conteo_zona_productos_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
        ]
      }
      conteo_detalle: {
        Row: ConteoDetalleRow
        Insert: ConteoDetalleInsert
        Update: ConteoDetalleUpdate
        Relationships: [
          {
            foreignKeyName: 'conteo_detalle_zona_id_fkey'
            columns: ['zona_id']
            referencedRelation: 'conteo_zonas'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conteo_detalle_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
        ]
      }
      roles: {
        Row: RolRow
        Insert: RolInsert
        Update: RolUpdate
        Relationships: []
      }
      etiquetas_pendientes: {
        Row: EtiquetaPendienteRow
        Insert: EtiquetaPendienteInsert
        Update: EtiquetaPendienteUpdate
        Relationships: [
          {
            foreignKeyName: 'etiquetas_pendientes_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
        ]
      }
      facturas_compra: {
        Row: FacturaCompraRow
        Insert: FacturaCompraInsert
        Update: FacturaCompraUpdate
        Relationships: []
      }
      items_factura_compra: {
        Row: ItemFacturaCompraRow
        Insert: ItemFacturaCompraInsert
        Update: ItemFacturaCompraUpdate
        Relationships: [
          {
            foreignKeyName: 'items_factura_compra_factura_id_fkey'
            columns: ['factura_id']
            referencedRelation: 'facturas_compra'
            referencedColumns: ['id']
          },
        ]
      }
      plan_cuentas: {
        Row: PlanCuentaRow
        Insert: PlanCuentaInsert
        Update: PlanCuentaUpdate
        Relationships: []
      }
      asientos: {
        Row: AsientoRow
        Insert: AsientoInsert
        Update: AsientoUpdate
        Relationships: []
      }
      asientos_items: {
        Row: AsientoItemRow
        Insert: AsientoItemInsert
        Update: AsientoItemUpdate
        Relationships: [
          {
            foreignKeyName: 'asientos_items_asiento_id_fkey'
            columns: ['asiento_id']
            referencedRelation: 'asientos'
            referencedColumns: ['id']
          },
        ]
      }
      activos_fijos: {
        Row: ActivoFijoRow
        Insert: ActivoFijoInsert
        Update: ActivoFijoUpdate
        Relationships: []
      }
      marcas: {
        Row: MarcaRow
        Insert: MarcaInsert
        Update: MarcaUpdate
        Relationships: []
      }
      ubicaciones: {
        Row: UbicacionRow
        Insert: UbicacionInsert
        Update: UbicacionUpdate
        Relationships: [
          {
            foreignKeyName: 'ubicaciones_parent_id_fkey'
            columns: ['parent_id']
            referencedRelation: 'ubicaciones'
            referencedColumns: ['id']
          },
        ]
      }
      producto_ubicacion: {
        Row: ProductoUbicacionRow
        Insert: ProductoUbicacionInsert
        Update: ProductoUbicacionUpdate
        Relationships: [
          {
            foreignKeyName: 'producto_ubicacion_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'producto_ubicacion_ubicacion_id_fkey'
            columns: ['ubicacion_id']
            referencedRelation: 'ubicaciones'
            referencedColumns: ['id']
          },
        ]
      }
      conteo_parcial: {
        Row: ConteoParcialRow
        Insert: ConteoParcialInsert
        Update: ConteoParcialUpdate
        Relationships: [
          {
            foreignKeyName: 'conteo_parcial_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'conteo_parcial_ubicacion_id_fkey'
            columns: ['ubicacion_id']
            referencedRelation: 'ubicaciones'
            referencedColumns: ['id']
          },
        ]
      }
      costos_item_venta: {
        Row: CostoItemVentaRow
        Insert: CostoItemVentaInsert
        Update: CostoItemVentaUpdate
        Relationships: [
          {
            foreignKeyName: 'costos_item_venta_item_venta_id_fkey'
            columns: ['item_venta_id']
            referencedRelation: 'items_venta'
            referencedColumns: ['id']
          },
        ]
      }
      costos_item_devolucion: {
        Row: CostoItemDevolucionRow
        Insert: CostoItemDevolucionInsert
        Update: CostoItemDevolucionUpdate
        Relationships: [
          {
            foreignKeyName: 'costos_item_devolucion_item_devolucion_id_fkey'
            columns: ['item_devolucion_id']
            referencedRelation: 'items_devolucion'
            referencedColumns: ['id']
          },
        ]
      }
      quiebres_stock: {
        Row: QuiebreStockRow
        Insert: QuiebreStockInsert
        Update: QuiebreStockUpdate
        Relationships: [
          {
            foreignKeyName: 'quiebres_stock_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
        ]
      }
      metricas_sku_diarias: {
        Row: MetricaSkuDiariaRow
        Insert: MetricaSkuDiariaInsert
        Update: MetricaSkuDiariaUpdate
        Relationships: [
          {
            foreignKeyName: 'metricas_sku_diarias_producto_id_fkey'
            columns: ['producto_id']
            referencedRelation: 'productos'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'metricas_sku_diarias_gondola_id_fkey'
            columns: ['gondola_id']
            referencedRelation: 'ubicaciones'
            referencedColumns: ['id']
          },
        ]
      }
      reglas_alerta: {
        Row: ReglaAlertaRow
        Insert: ReglaAlertaInsert
        Update: ReglaAlertaUpdate
        Relationships: []
      }
      alertas: {
        Row: AlertaRow
        Insert: AlertaInsert
        Update: AlertaUpdate
        Relationships: [
          {
            foreignKeyName: 'alertas_regla_codigo_fkey'
            columns: ['regla_codigo']
            referencedRelation: 'reglas_alerta'
            referencedColumns: ['codigo']
          },
        ]
      }
    }
    Views: {
      vista_clientes: {
        Row: VistaClienteRow
        Relationships: []
      }
      vista_proyectos: {
        Row: VistaProyectoRow
        Relationships: []
      }
      vista_tableros: {
        Row: VistaTableroRow
        Relationships: []
      }
      vista_tableros_usuario: {
        Row: VistaTableroUsuarioRow
        Relationships: []
      }
      vista_cobertura_stock: {
        Row: CoberturaStockRow
        Relationships: []
      }
      vista_desfasajes_produccion: {
        Row: DesfasajeProduccionRow
        Relationships: []
      }
      vista_tareas: {
        Row: VistaTareaRow
        Relationships: []
      }
      vista_empleados_saldo: {
        Row: EmpleadoConSaldo
        Relationships: []
      }
      pedidos_tienda: {
        Row: PedidoTiendaRow
        Insert: PedidoTiendaInsert
        Update: PedidoTiendaUpdate
        Relationships: []
      }
      items_pedido_tienda: {
        Row: ItemPedidoTiendaRow
        Insert: ItemPedidoTiendaInsert
        Update: ItemPedidoTiendaUpdate
        Relationships: [
          {
            foreignKeyName: 'items_pedido_tienda_pedido_id_fkey'
            columns: ['pedido_id']
            referencedRelation: 'pedidos_tienda'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Functions: {
      fn_importar_fichajes: {
        Args: { p_import_id: string; p_marcaciones: Json }
        Returns: Json
      }
      fn_registrar_fichaje: {
        Args: {
          p_id: string
          p_empleado_id: number
          p_pin: string
          p_tipo?: TipoFichaje
          p_origen?: OrigenFichaje
          p_momento?: string
        }
        Returns: Json
      }
      fn_set_pin: {
        Args: { p_empleado_id: number; p_pin: string }
        Returns: undefined
      }
      fn_validar_pin: {
        Args: { p_empleado_id: number; p_pin: string }
        Returns: boolean
      }
      fn_tiene_pin: {
        Args: { p_empleado_id: number }
        Returns: boolean
      }
      fn_materializar_tareas_turno: {
        Args: { p_fecha: string }
        Returns: number
      }
      fn_plantillas_tareas_dia: {
        Args: { p_fecha: string }
        Returns: TareaRecurrenteRow[]
      }
      fn_asignados_tareas_dia: {
        Args: { p_fecha: string }
        Returns: { plantilla_id: string; empleado_id: number; notas: string | null }[]
      }
      fn_marcar_tareas_vencidas: {
        Args: Record<string, never>
        Returns: number
      }
      fn_completar_tarea: {
        Args: { p_tarea_id: string; p_evidencia_url?: string | null; p_nota?: string | null }
        Returns: undefined
      }
      // ── Tareas v2 (migs 269–284) ──
      fn_tareas_resumen_semana: {
        Args: { p_lunes: string }
        Returns: Json
      }
      fn_personas_turno: {
        Args: { p_fecha: string; p_turno_id: number }
        Returns: { empleado_id: number; nombre: string; rol_operativo: string; estado: string; notas: string | null }[]
      }
      fn_a_quien_le_toca: {
        Args: { p_fecha: string; p_turno_id: number; p_puestos: string[] }
        Returns: { empleado_id: number; nombre: string; notas: string | null }[]
      }
      fn_tarea_no_se_pudo: {
        Args: { p_tarea_id: string; p_motivo: MotivoNoSePudo; p_detalle?: string | null }
        Returns: undefined
      }
      fn_tarea_cancelar: {
        Args: { p_tarea_id: string; p_motivo?: string | null }
        Returns: undefined
      }
      fn_tarea_crear_puntual: {
        Args: {
          p_fecha: string
          p_turno_id: number
          p_titulo: string
          p_descripcion?: string | null
          p_hora?: string | null
          p_duracion_min?: number | null
          p_empleado_ids?: number[] | null
          p_roles_puesto?: string[] | null
          p_modo?: ModoTarea
          p_prioridad?: PrioridadTarea
          p_area?: AreaTarea | null
          p_privada?: boolean
          p_requiere_evidencia?: boolean
          p_checklist?: string[]
          p_tipo_actividad?: TipoActividadTarea
          p_avisar_atraso_min?: number | null
        }
        Returns: string[]
      }
      fn_tarea_editar: {
        Args: { p_tarea_id: string; p_cambios: Json }
        Returns: undefined
      }
      fn_agenda_mover: {
        Args: {
          p_tarea_id: string
          p_inicio_at?: string | null
          p_fin_at?: string | null
          p_sin_hora?: boolean
          p_area?: AreaTarea | null
          p_asignados?: number[] | null
        }
        Returns: undefined
      }
      fn_tarea_corregir_hora: {
        Args: { p_tarea_id: string; p_campo: 'iniciada' | 'completada'; p_nueva: string }
        Returns: undefined
      }
      fn_tarea_checklist_paso: {
        Args: { p_tarea_id: string; p_paso: number; p_hecho: boolean }
        Returns: undefined
      }
      fn_tarea_nota: {
        Args: { p_tarea_id: string; p_nota: string | null }
        Returns: undefined
      }
      fn_tarea_historial: {
        Args: { p_tarea_id: string }
        Returns: TareaHistorialRow[]
      }
      fn_rutina_historial: {
        Args: { p_plantilla_id: string }
        Returns: Omit<TareaHistorialRow, 'en_nombre_de'>[]
      }
      fn_notas_proximo_turno: {
        Args: { p_fecha: string; p_turno_id: number }
        Returns: { tarea_id: string; fecha: string; turno_id: number; titulo: string; nota: string; estado: string; quien: string | null }[]
      }
      fn_mi_turno: {
        Args: { p_fecha: string }
        Returns: { turno_id: number; turno: string; empleado_id: number; nombre: string; rol_operativo: string; soy_yo: boolean }[]
      }
      fn_rutina_guardar: {
        Args: { p_id: string | null; p_datos: Json; p_aplicar?: AplicaDesde; p_asignados?: number[] | null }
        Returns: string
      }
      fn_rutina_quitar: {
        Args: { p_id: string; p_motivo?: string | null; p_aplicar?: AplicaDesde }
        Returns: number | null
      }
      fn_rutina_reactivar: {
        Args: { p_id: string; p_aplicar?: AplicaDesde }
        Returns: undefined
      }
      fn_rutina_pedir_quitar: {
        Args: { p_id: string; p_motivo: string }
        Returns: number
      }
      fn_pedido_resolver: {
        Args: { p_pedido_id: number; p_aprobar: boolean; p_nota?: string | null }
        Returns: undefined
      }
      fn_agenda_actualizar_hoy: {
        Args: { p_turno_id: number; p_plantilla_id?: string | null }
        Returns: number
      }
      fn_rechazar_tarea: {
        Args: { p_tarea_id: string; p_motivo: string }
        Returns: undefined
      }
      fn_iniciar_tarea: {
        Args: { p_tarea_id: string }
        Returns: undefined
      }
      fn_omitir_tarea: {
        Args: { p_tarea_id: string; p_motivo: string }
        Returns: undefined
      }
      fn_reabrir_tarea: {
        Args: { p_tarea_id: string }
        Returns: undefined
      }
      fn_trasladar_tarea: {
        Args: { p_tarea_id: string }
        Returns: string
      }
      fn_cumplimiento_tareas: {
        Args: { p_desde: string; p_hasta: string; p_empleado_id?: number | null }
        Returns: Json
      }
      fn_generar_cronograma: {
        Args: {
          p_patron_id: number
          p_desde: string
          p_hasta: string
          p_sobrescribir?: boolean
          p_aplicar?: boolean
        }
        Returns: Json
      }
      fn_cerrar_dia_asistencia: {
        Args: { p_fecha: string }
        Returns: number
      }
      fn_recalcular_asistencia_empleado: {
        Args: { p_empleado_id: number; p_fecha: string }
        Returns: undefined
      }
      fn_corregir_fichaje: {
        Args: {
          p_empleado_id: number
          p_momento: string
          p_tipo: TipoFichaje
          p_motivo: string
        }
        Returns: string
      }
      fn_anular_fichaje: {
        Args: { p_fichaje_id: string; p_motivo: string }
        Returns: undefined
      }
      fn_crear_venta: {
        Args: {
          p_turno_id: number
          p_usuario_id: string
          p_pagos: Json
          p_items: Json
          p_cliente_uuid?: string | null
          p_cliente_id?: number | null
          p_forzar_turno?: boolean
          /** Hora real de la venta (cola offline / intento de cobro). Null = now(). */
          p_fecha?: string | null
        }
        Returns: VentaRow
      }
      fn_registrar_venta_cobro_terminal: {
        Args: {
          p_cobro_id: string
        }
        Returns: VentaRow
      }
      fn_abrir_turno: {
        Args: { p_monto_apertura: number }
        Returns: CajaTurnoRow
      }
      fn_resumen_turno: {
        Args: { p_turno_id: number }
        Returns: Json
      }
      fn_cerrar_turno: {
        Args: {
          p_turno_id: number
          p_monto_cierre_real: number
          p_novedades?: string | null
        }
        Returns: Json
      }
      fn_saldo_cta_cte_cliente: {
        Args: { p_cliente_id: number }
        Returns: number
      }
      fn_buscar_deudores: {
        Args: { p_busqueda: string; p_limite?: number }
        Returns: DeudorBuscado[]
      }
      fn_limite_sugerido_empleado: {
        Args: { p_empleado_id: number }
        Returns: number
      }
      fn_cobrar_cta_cte: {
        Args: {
          p_deudor_tipo: string
          p_deudor_id: number
          p_monto: number
          p_usuario_id: string
          p_cuenta_id?: number | null
          p_turno_id?: number | null
          p_fecha?: string | null
          p_nota?: string | null
        }
        Returns: Json
      }
      fn_cobros_fiado_turno: {
        Args: { p_turno_id: number }
        Returns: number
      }
      fn_registrar_adelanto: {
        Args: {
          p_empleado_id: number
          p_periodo: string
          p_monto: number
          p_cuenta_id: number
          p_usuario_id: string
          p_fecha?: string | null
          p_concepto?: string | null
        }
        Returns: NovedadEmpleadoRow
      }
      fn_anular_adelanto: {
        Args: { p_novedad_id: number; p_usuario_id: string }
        Returns: undefined
      }
      fn_mi_empleado_id: {
        Args: Record<string, never>
        Returns: number | null
      }
      fn_mi_saldo_cta_cte: {
        Args: Record<string, never>
        Returns: number
      }
      fn_mi_cta_cte: {
        Args: { p_limite?: number }
        Returns: {
          id: number
          fecha: string
          tipo: string
          concepto: string | null
          monto: number
        }[]
      }
      fn_mis_novedades: {
        Args: { p_periodo?: string | null }
        Returns: {
          id: number
          fecha: string
          periodo: string
          tipo: string
          concepto: string | null
          monto: number
        }[]
      }
      fn_tiene_permiso: {
        Args: {
          p_clave: string
        }
        Returns: boolean
      }
      fn_generar_liquidacion: {
        Args: {
          p_periodo: string
          p_usuario_id: string
        }
        Returns: LiquidacionLoteRow
      }
      fn_confirmar_liquidacion: {
        Args: {
          p_lote_id: number
          p_usuario_id: string
        }
        Returns: LiquidacionLoteRow
      }
      fn_pagar_liquidacion: {
        Args: {
          p_lote_id: number
          p_cuenta_id: number
          p_usuario_id: string
        }
        Returns: LiquidacionLoteRow
      }
      fn_calcular_evaluacion: {
        Args: {
          p_periodo: string
          p_empleado_id?: number | null
        }
        Returns: EvaluacionCalculadaRow[]
      }
      fn_guardar_evaluacion: {
        Args: {
          p_empleado_id: number
          p_periodo: string
          p_puntaje_manual?: number | null
          p_comentario?: string | null
          p_usuario_id?: string | null
        }
        Returns: EvaluacionDesempenoRow
      }
      fn_resumen_reincidencias: {
        Args: { p_empleado_id: number; p_tipologia_id: number; p_fecha?: string | null }
        Returns: Json
      }
      fn_registrar_incidencia: {
        Args: {
          p_empleado_id: number
          p_tipologia_id: number
          p_descripcion: string
          p_fecha?: string | null
          p_turno_id?: number | null
          p_tarea_turno_id?: string | null
          p_gravedad?: string | null
          p_accion_correctiva?: string | null
        }
        Returns: IncidenciaRow
      }
      fn_cerrar_incidencia: {
        Args: { p_id: number; p_accion_correctiva?: string | null }
        Returns: IncidenciaRow
      }
      fn_aplicar_sancion: {
        Args: {
          p_empleado_id: number
          p_tipo: string
          p_fecha: string
          p_motivo: string
          p_dias?: number | null
          p_incidencia_ids?: number[]
          p_referencia_acta?: string | null
          p_resolucion?: string | null
        }
        Returns: SancionRow
      }
      fn_anular_sancion: {
        Args: { p_id: number; p_motivo: string }
        Returns: SancionRow
      }
      fn_entregar_pase_turno: {
        Args: {
          p_fecha: string
          p_turno_saliente_id: number
          p_turno_entrante_id: number | null
          p_reposicion: string | null
          p_orden_limpieza: string | null
          p_novedades: string | null
          p_pendientes?: Json
          p_entregar?: boolean
          p_saliente_empleado_id?: number | null
        }
        Returns: PaseTurnoRow
      }
      fn_recibir_pase_turno: {
        Args: {
          p_pase_id: number
          p_conforme_reposicion: boolean
          p_conforme_orden: boolean
          p_conforme_novedades: boolean
          p_conforme_pendientes: boolean
          p_observaciones?: string | null
          p_entrante_empleado_id?: number | null
        }
        Returns: PaseTurnoRow
      }
      fn_dashboard_rrhh: {
        Args: Record<string, never>
        Returns: Json
      }
      fn_dashboard_disciplina: {
        Args: Record<string, never>
        Returns: Json
      }
      fn_anular_venta: {
        Args: {
          p_venta_id: number
          p_usuario_id: string
        }
        Returns: undefined
      }
      fn_actualizar_pedido: {
        Args: {
          p_pedido_id: number
          p_proveedor_id: number
          p_fecha_entrega: string | null
          p_terminos_pago: string | null
          p_estado: string
          p_items: Json
        }
        Returns: PedidoRow
      }
      fn_recibir_pedido: {
        Args: {
          p_pedido_id: number
          p_proveedor_id: number
          p_usuario_id: string
          p_condicion_pago_dias: number
          p_items: Json
          /** Item_ids confirmados como faltantes ("no vino"). Migración 137; opcional para compatibilidad. */
          p_no_vino?: Json
        }
        Returns: {
          cuenta_a_pagar_id: number
          cuentas: {
            cuenta_a_pagar_id: number
            numero_factura: string | null
            monto: number
          }[]
          total_recibido: number
          es_parcial: boolean
          variaciones: {
            producto_id: number
            costo_anterior: number
            costo_nuevo: number
            variacion_pct: number
          }[]
        }
      }
      /** Envoltorio de fn_recibir_pedido (mig 349): anota quién recibió y nunca deja la orden parcial. */
      fn_registrar_recepcion: {
        Args: {
          p_pedido_id: number
          p_proveedor_id: number
          p_usuario_id: string
          p_condicion_pago_dias: number
          p_items: Json
          p_no_vino?: Json
          p_observaciones?: string | null
        }
        Returns: Json
      }
      /** Cierra una orden "recibido en parte" con lo que llegó (mig 348). */
      fn_cerrar_recepcion_parcial: {
        Args: {
          p_pedido_id: number
          p_observaciones?: string | null
          p_previsualizar?: boolean
        }
        Returns: Json
      }
      fn_revertir_recepcion: {
        Args: { p_pedido_id: number }
        Returns: {
          pedido_id: number
          estado: string
          items_revertidos: number
        }
      }
      fn_productos_a_reponer: {
        Args: { p_proveedor_id: number | null }
        Returns: {
          id: number
          nombre: string
          codigo_barras: string | null
          precio_costo: number
          stock_actual: number
          stock_minimo: number
          proveedor_id: number | null
          proveedor_nombre: string | null
          /** Agregado por la migración 129 (faltaba en estos tipos). */
          venta_por_peso: boolean
        }[]
      }
      /** Compras por cobertura (mig 151): velocity 30d + tránsito + sugerido. */
      fn_sugerencias_compra: {
        Args: { p_proveedor_id: number | null }
        Returns: {
          producto_id: number
          nombre: string
          codigo_barras: string | null
          proveedor_id: number | null
          proveedor_nombre: string | null
          venta_por_peso: boolean
          es_critico: boolean
          producto_nuevo: boolean
          stock_actual: number
          stock_minimo: number
          venta_30d: number
          venta_diaria: number
          /** null = sin ventas recientes. */
          dias_stock: number | null
          stock_en_transito: number
          borrador_pendiente: number
          dias_cobertura_objetivo: number
          dias_seguridad: number
          frecuencia_reposicion_dias: number
          punto_reposicion: number
          stock_objetivo: number
          requiere_compra: boolean
          cantidad_sugerida: number
          multiplo_compra: number | null
          cantidad_sugerida_redondeada: number
          clase_abc: string | null
          /** Gateado por permiso 'costos' (0/null para cajeros). */
          precio_costo: number
          ultimo_costo: number | null
          variacion_costo_pct: number | null
          precio_venta: number
          margen_pct: number | null
          /** v3 (mig 196): por qué el sugerido es el que es. */
          dias_sin_stock_30d: number
          venta_diaria_base: number
          factor_quiebre: number
          origen_parametros: string
        }[]
      }
      fn_costo_receta: {
        Args: {
          p_producto_id: number
          p_depth?: number
        }
        Returns: number
      }
      fn_iniciar_orden_produccion: {
        Args: {
          p_orden_id: number
          p_usuario_id: string
        }
        Returns: {
          orden_id: number
          costo_total: number
        }
      }
      fn_cerrar_orden_produccion: {
        Args: {
          p_orden_id: number
          p_cantidad_producida: number
          p_usuario_id: string
          p_consumos?: Json
        }
        Returns: {
          orden_id: number
          lote_id: number | null
          costo_unitario: number
          costo_total: number
          merma: number
        }
      }
      fn_produccion_rapida: {
        Args: {
          p_producto_id: number
          p_receta_id: number
          p_cantidad: number
          p_usuario_id: string
          p_nota?: string | null
        }
        Returns: {
          orden_id: number
          lote_id: number | null
          costo_unitario: number
          costo_total: number
          merma: number
        }
      }
      fn_cancelar_orden_produccion: {
        Args: {
          p_orden_id: number
          p_usuario_id: string
        }
        Returns: {
          orden_id: number
          estado: string
        }
      }
      fn_convertir_unidad: {
        Args: {
          p_cantidad: number
          p_desde: string
          p_hacia: string
        }
        Returns: number
      }
      fn_generar_ordenes_reposicion: {
        Args: Record<string, never>
        Returns: number
      }
      fn_insumos_a_comprar: {
        Args: Record<string, never>
        Returns: {
          insumo_id: number
          insumo_nombre: string
          codigo_barras: string | null
          unidad: string
          proveedor_id: number | null
          proveedor_nombre: string | null
          requerido: number
          stock_actual: number
          a_comprar: number
          precio_costo: number
          costo_estimado: number
        }[]
      }
      /** v18 (mig 148): + p_cuotas (plan de cuotas del saldo: null = no tocar,
       *  [] = quitarlo, [..] = redefinirlo con Σ = saldo post-pagos).
       *  v16 (mig 146): + p_redondeo (ajuste +/− para que el total dé exacto
       *  como el papel; asienta contra 5.2.10). p_pago acepta objeto o LISTA
       *  (mig 145) de { cuenta_origen_id, monto, forma_pago?, comprobante?,
       *  fecha?, nota? }: fecha ≤ hoy paga en la misma transacción vía
       *  fn_pagar_cuenta; fecha FUTURA queda en pagos_programados sin debitar.
       *  v12 (mig 132) reconcilia el stock por delta; p_lineas puede traer
       *  `fecha_vencimiento` para corregir el lote.
       *  v26 (mig 325): p_lineas acepta `cantidad_sin_cargo` (unidades que
       *  entran a stock sin sumar al neto ni al costo; `cantidad` = pagadas). */
      fn_guardar_factura_compra: {
        Args: {
          p_cuenta_id: number
          p_pedido_id: number
          p_proveedor_id: number | null
          p_fecha: string
          p_afecta_precio_venta: boolean
          p_usuario_id: string
          p_lineas: Json
          p_percepciones?: Json
          p_gastos_no_debitables?: number
          p_pago?: Json
          p_redondeo?: number
          p_cuotas?: Json
        }
        Returns: undefined
      }
      /** Define/reemplaza/quita el plan de cuotas de una deuda (mig 148).
       *  [] quita el plan; la suma debe coincidir con el saldo pendiente.
       *  Sincroniza cuentas_a_pagar.fecha_vencimiento = 1ª cuota impaga. */
      fn_definir_cuotas_cuenta: {
        Args: {
          p_cuenta_id: number
          p_usuario_id: string
          p_cuotas: Json
        }
        Returns: undefined
      }
      /** Ejecuta un pago programado (mig 146): debita HOY vía fn_pagar_cuenta
       *  y marca la fila como 'ejecutado'. v3 (mig 155): + p_comprobante, el
       *  n° de transferencia se carga al ejecutar (cuando la plata sale). */
      fn_ejecutar_pago_programado: {
        Args: {
          p_programado_id: number
          p_usuario_id: string
          p_comprobante?: string | null
        }
        Returns: Json
      }
      /** Anula una factura de compra de orden (mig 133): revierte el stock a lo
       *  recibido, reabre la deuda como provisoria y borra el asiento. */
      fn_anular_factura_compra: {
        Args: {
          p_cuenta_id: number
          p_usuario_id: string
        }
        Returns: undefined
      }
      /** Borra (cancela) una orden de compra completa (mig 134): anula facturas,
       *  revierte la recepción y deja la orden en 'cancelado'. */
      fn_cancelar_pedido: {
        Args: {
          p_pedido_id: number
          p_usuario_id: string
        }
        Returns: undefined
      }
      /** Motor de precios en SQL (mig 109) — espejo de lib/pricing/motor.ts. */
      fn_precio_venta: {
        Args: {
          p_costo: number
          p_margen_pct: number
          p_iva_venta_pct?: number | null
        }
        Returns: number
      }
      fn_abrir_sesion_conteo: {
        Args: {
          p_nombre: string
          p_umbral?: number
          p_zonas?: Json
          p_notas?: string | null
        }
        Returns: ConteoSesionRow
      }
      fn_iniciar_zona: {
        Args: { p_zona_id: number }
        Returns: ConteoZonaRow
      }
      fn_cerrar_zona: {
        Args: { p_zona_id: number }
        Returns: ConteoZonaRow
      }
      fn_registrar_conteo: {
        Args: {
          p_zona_id: number
          p_producto_id: number
          p_cantidad: number
          p_observacion?: string | null
          p_es_reconteo?: boolean
        }
        Returns: ConteoDetalleRow
      }
      fn_pasar_a_revision: {
        Args: { p_sesion_id: number }
        Returns: ConteoSesionRow
      }
      fn_solicitar_reconteo: {
        Args: {
          p_sesion_id: number
          p_producto_ids: number[]
          p_reconteo_user_id?: string | null
        }
        Returns: number
      }
      fn_conteo_diferencias: {
        Args: { p_sesion_id: number }
        Returns: ConteoDiferenciaRow[]
      }
      fn_cerrar_sesion_conteo: {
        Args: { p_sesion_id: number; p_confirmo_sync?: boolean }
        Returns: Json
      }
      /** Tareas de conteo con alcance (migs 222 a 228). */
      fn_conteo_alcance: {
        Args: { p_criterios: Json }
        Returns: ConteoAlcanceRow[]
      }
      fn_conteo_previsualizar_tareas: {
        Args: { p_zonas: Json }
        Returns: Json
      }
      fn_agregar_tareas_conteo: {
        Args: { p_sesion_id: number; p_zonas: Json }
        Returns: Json
      }
      fn_reasignar_tarea_conteo: {
        Args: { p_zona_id: number; p_responsable: string | null }
        Returns: ConteoZonaRow
      }
      fn_quitar_tarea_conteo: {
        Args: { p_zona_id: number }
        Returns: number
      }
      fn_reabrir_sesion_conteo: {
        Args: { p_sesion_id: number }
        Returns: ConteoSesionRow
      }
      fn_conteo_avance: {
        Args: { p_sesion_id: number }
        Returns: ConteoAvanceRow[]
      }
      fn_conteo_cobertura: {
        Args: { p_sesion_id: number }
        Returns: ConteoCoberturaRow[]
      }
      fn_aprobar_conteo: {
        Args: {
          p_conteo_id: number
          p_aprobador_id: string
        }
        Returns: undefined
      }
      fn_crear_ajuste_stock: {
        Args: {
          p_usuario_id: string
          p_razon: string
          p_razon_detalle: string | null
          p_items: Json
        }
        Returns: AjusteStockRow
      }
      fn_ultimo_movimiento_por_producto: {
        Args: Record<string, never>
        Returns: {
          producto_id: number
          ultimo_movimiento: string
        }[]
      }
      fn_eliminar_producto: {
        Args: { p_id: number }
        Returns: undefined
      }
      fn_producto_eliminable: {
        Args: { p_id: number }
        Returns: boolean
      }
      fn_crear_movimiento: {
        Args: {
          p_cuenta_id: number
          p_tipo: string
          p_monto: number
          p_descripcion: string
          p_categoria: string | null
          p_fecha: string | null
          p_usuario_id: string
        }
        Returns: MovimientoCuentaRow
      }
      fn_crear_transferencia: {
        Args: {
          p_origen_id: number
          p_destino_id: number
          p_monto: number
          p_descripcion: string
          p_fecha: string | null
          p_usuario_id: string
        }
        Returns: string
      }
      fn_crear_asiento: {
        Args: {
          p_fecha: string
          p_descripcion: string
          p_usuario_id: string
          p_lineas: Json
        }
        Returns: AsientoRow
      }
      fn_crear_egreso: {
        Args: {
          p_descripcion: string
          p_monto: number
          p_categoria: string
          p_fecha: string | null
          p_usuario_id: string
          p_turno_id: number | null
          p_cuenta_origen_id?: number | null
        }
        Returns: EgresoRow
      }
      fn_anular_egreso: {
        Args: {
          p_egreso_id: number
          p_usuario_id: string
        }
        Returns: undefined
      }
      /** v2 (mig 149): el pago puede ser parcial o nulo (p_pago.monto opcional,
       *  origen 'ninguno'); el saldo queda como deuda (cuentas_a_pagar.monto =
       *  SALDO impago) con vencimiento p_cta_cte o dividido en p_cuotas.
       *  Devuelve además pagado/saldo/cuenta_a_pagar_id. */
      fn_registrar_compra_directa: {
        Args: {
          p_usuario_id: string
          p_proveedor_id: number
          p_fecha: string | null
          p_fiscal: Json
          p_lineas: Json
          p_gasto: Json
          p_mueve_stock: boolean
          p_afecta_precio_venta: boolean
          p_pago: Json
          p_cta_cte?: Json
          p_cuotas?: Json
        }
        Returns: Json
      }
      fn_anular_compra_directa: {
        Args: {
          p_factura_id: number
          p_usuario_id: string
        }
        Returns: undefined
      }
      fn_validar_factura_compra: {
        Args: { p_factura_id: number; p_validar?: boolean }
        Returns: undefined
      }
      /** Elimina una factura de proveedor y revierte todo lo que generó (mig
       *  342): pagos, costo/precio, stock (aunque quede negativo), recepción,
       *  deuda y asientos. Con p_previsualizar no escribe: devuelve qué haría. */
      fn_eliminar_factura_compra: {
        Args: {
          p_cuenta_id?: number | null
          p_factura_id?: number | null
          p_previsualizar?: boolean
        }
        Returns: Json
      }
      /** Elimina una recepción que todavía no tiene factura (mig 345): revierte
       *  pagos y stock, borra la deuda y la orden vuelve a "Por recibir". */
      fn_eliminar_recepcion_sin_factura: {
        Args: { p_cuenta_id: number; p_previsualizar?: boolean }
        Returns: Json
      }
      /** Marca o desmarca "el proveedor debe la factura" (mig 343). */
      fn_marcar_factura_adeudada: {
        Args: { p_cuenta_id: number; p_adeudada: boolean; p_nota?: string | null }
        Returns: undefined
      }
      fn_controlar_compra_directa: {
        Args: {
          p_factura_id: number
          p_usuario_id: string
          p_tipo: string | null
          p_punto: string | null
          p_numero: string | null
          p_cuit: string | null
          p_controlada: boolean
        }
        Returns: undefined
      }
      /** v3 (mig 144): forma de pago/comprobante estructurados + sobrepago
       *  (el excedente asienta Debe 5.2.10 y la deuda queda pagada). */
      fn_pagar_cuenta: {
        Args: {
          p_cuenta_id: number
          p_usuario_id: string
          p_cuenta_origen_id: number
          p_monto: number
          p_fecha?: string | null
          p_nota?: string | null
          p_forma_pago?: string | null
          p_comprobante?: string | null
        }
        Returns: Json
      }
      fn_validar_arqueo: {
        Args: {
          p_usuario_id: string
          p_sangria_ids: number[]
          p_monto_fisico: number
          p_nota: string | null
        }
        Returns: {
          arqueo_id: number
          monto_esperado: number
          monto_fisico: number
          diferencia: number
          estado: string
        }
      }
      fn_generar_remesa: {
        Args: {
          p_usuario_id: string
          p_cuenta_id: number
          p_monto: number
          p_comprobante: string | null
          p_nota: string | null
        }
        Returns: {
          remesa_id: number
          movimiento_id: number
          saldo_nuevo: number
        }
      }
      fn_arqueo_boveda: {
        Args: {
          p_usuario_id: string
          p_contado: number
          p_detalle: Json | null
          p_nota: string | null
          p_aplicar_ajuste: boolean
        }
        Returns: {
          id: number
          saldo_sistema: number
          contado: number
          diferencia: number
          ajuste_aplicado: boolean
        }
      }
      fn_registrar_mov_caja_fuerte: {
        Args: {
          p_usuario_id: string
          p_tipo: string
          p_monto: number
          p_nota: string
        }
        Returns: {
          id: number
          tipo: string
          monto: number
        }
      }
      fn_acreditar_pago: {
        Args: {
          p_acreditacion_id: number
          p_usuario_id: string
          p_fecha_real: string | null
        }
        Returns: {
          movimiento_id: number
          monto_neto: number
          saldo_nuevo: number
        }
      }
      fn_aplicar_conciliacion: {
        Args: {
          p_usuario_id: string
          p_cuenta_id: number
          p_nombre_archivo: string | null
          p_lineas: Json
        }
        Returns: {
          extracto_id: number
          total: number
          conciliadas: number
          anomalias: number
        }
      }
      fn_cerrar_periodo: {
        Args: { p_usuario_id: string; p_anio: number; p_mes: number }
        Returns: undefined
      }
      fn_reabrir_periodo: {
        Args: { p_usuario_id: string; p_anio: number; p_mes: number }
        Returns: undefined
      }
      fn_crear_devolucion: {
        Args: {
          p_venta_id: number
          p_usuario_id: string
          p_turno_id: number | null
          p_motivo: string | null
          p_tipo_reembolso: string
          p_cliente_id: number | null
          p_items: Json
        }
        Returns: {
          devolucion_id: number
          total_devuelto: number
          nota_credito_id: number | null
          codigo_nc: string | null
        }
      }
      fn_crear_activo: {
        Args: {
          p_nombre: string
          p_descripcion: string | null
          p_fecha_adquisicion: string
          p_valor_origen: number
          p_vida_util_meses: number
          p_valor_residual: number
          p_usuario_id: string
        }
        Returns: ActivoFijoRow
      }
      fn_importar_productos: {
        Args: { p_filas: Json }
        Returns: Json
      }
      fn_importar_clientes: {
        Args: { p_filas: Json }
        Returns: Json
      }
      fn_importar_categorias: {
        Args: { p_filas: Json }
        Returns: Json
      }
      fn_importar_proveedores: {
        Args: { p_filas: Json }
        Returns: Json
      }
      fn_snapshot_metricas_diarias: {
        Args: { p_fecha?: string | null }
        Returns: number
      }
      fn_backfill_metricas_diarias: {
        Args: { p_desde: string; p_hasta: string }
        Returns: number
      }
      fn_quiebres: {
        Args: {
          p_desde?: string | null
          p_hasta?: string | null
          p_solo_abiertos?: boolean
        }
        Returns: QuiebreConProducto[]
      }
      fn_resumen_skus: {
        Args: { p_desde: string; p_hasta: string }
        Returns: ResumenSkuRow[]
      }
      fn_metricas_sku: {
        Args: { p_producto_id: number; p_desde: string; p_hasta: string }
        Returns: Json
      }
      fn_metricas_agrupadas: {
        Args: { p_dimension: string; p_desde: string; p_hasta: string }
        Returns: MetricaAgrupadaRow[]
      }
      fn_tablero_gerencial: {
        Args: { p_desde: string; p_hasta: string }
        Returns: Json
      }
      fn_mapa_semaforo: {
        Args: { p_desde: string; p_hasta: string }
        Returns: Json
      }
      fn_mapa_nodo_skus: {
        Args: { p_ubicacion_id: number; p_desde: string; p_hasta: string }
        Returns: MapaSkuRow[]
      }
      /** Régimen del comercio según config_fiscal (mig 311): responsable_inscripto | monotributista | exento. */
      fn_regimen_iva: {
        Args: Record<string, never>
        Returns: string
      }
      /**
       * Finanzas › Tablero (mig 321): ventas brutas (con IVA), netas de IVA y
       * devoluciones, IVA, devoluciones, CMV congelado y `estimado` del período,
       * sumando fn_ventas_diarias v2 (la fórmula única del margen neto). Exige
       * permiso `finanzas`.
       */
      fn_resultado_periodo: {
        Args: { p_desde: string; p_hasta: string }
        Returns: Json
      }
      /** Conteo por ubicación (mig 207). p_ubicacion_id null = solo cerrar. */
      fn_guardar_conteo_ubicacion: {
        Args: {
          p_usuario_id: string
          p_ubicacion_id: number | null
          p_items: Json
          p_cerrar?: boolean
        }
        Returns: Json
      }
      fn_conteos_parciales_abiertos: {
        Args: Record<string, never>
        Returns: ConteoParcialAbiertoRow[]
      }
      fn_evaluar_alertas: {
        Args: { p_origen?: string; p_si_antiguedad_min?: number | null }
        Returns: Json
      }
      fn_alertas: {
        Args: { p_dias_resueltas?: number }
        Returns: AlertaListadoRow[]
      }
      fn_resumen_alertas: {
        Args: Record<string, never>
        Returns: Json
      }
      fn_crear_tarea_alertas: {
        Args: {
          p_alerta_ids: number[]
          p_titulo: string
          p_descripcion: string
          p_responsable_id: string
          p_fecha_limite: string | null
          p_prioridad: string
        }
        Returns: number
      }
      fn_posponer_alertas: {
        Args: { p_alerta_ids: number[]; p_dias: number; p_motivo: string }
        Returns: number
      }
      fn_reabrir_alertas: {
        Args: { p_alerta_ids: number[] }
        Returns: number
      }
      fn_actualizar_regla_alerta: {
        Args: {
          p_codigo: string
          p_activa: boolean
          p_severidad: string
          p_parametros: Json
        }
        Returns: undefined
      }
    }
    Enums: {
      rol: Rol
      estado_turno: EstadoTurno
      estado_venta: EstadoVenta
      estado_lote: EstadoLote
      tipo_movimiento: TipoMovimiento
      estado_pedido: EstadoPedido
      estado_cuenta_pagar: EstadoCuentaPagar
      tipo_cuenta: TipoCuenta
      tipo_movimiento_cuenta: TipoMovimientoCuenta
    }
    CompositeTypes: { [_ in never]: never }
  }
}
