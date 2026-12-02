import type { CierreDiarioInput, CierreDiarioResult } from '../types/cierreDiario';
import { formatearPesos, formatearPesosExactos } from './currency';

export interface FilaPdf {
  etiqueta: string;
  valor: string;
  destacada?: boolean;
  /** Input field this row shows; rows whose field is omitted are dropped. */
  campo?: keyof CierreDiarioInput;
}

/** Row blocks of the PDF, in order; a separator line is drawn between blocks. */
export function construirBloquesCierre(
  input: CierreDiarioInput,
  result: CierreDiarioResult,
  omitir: (keyof CierreDiarioInput)[] = [],
): FilaPdf[][] {
  const exacto = formatearPesosExactos;
  const bloques: FilaPdf[][] = [
    [
      { etiqueta: 'Efectivo', valor: exacto(input.efectivo), campo: 'efectivo' },
      { etiqueta: 'PedidosYa efectivo', valor: exacto(input.pedidosYaEfectivo), campo: 'pedidosYaEfectivo' },
      { etiqueta: 'PedidosYa online', valor: exacto(input.pedidosYa), campo: 'pedidosYa' },
      { etiqueta: 'Transferencia', valor: exacto(input.debito), campo: 'debito' },
      { etiqueta: 'Rappi', valor: exacto(input.rappi), campo: 'rappi' },
      { etiqueta: 'Posnet Getnet', valor: exacto(input.posnetGetnet), campo: 'posnetGetnet' },
      { etiqueta: 'Posnet Mercado Pago', valor: exacto(input.posnetMercadoPago), campo: 'posnetMercadoPago' },
      { etiqueta: 'Cuenta corriente', valor: exacto(input.cuentaCorriente), campo: 'cuentaCorriente' },
    ],
    [
      { etiqueta: 'T', valor: formatearPesos(result.total), destacada: true },
      { etiqueta: 'Cigarrillos', valor: exacto(input.cigarrillos), campo: 'cigarrillos' },
      { etiqueta: 'Cargas', valor: exacto(input.cargas), campo: 'cargas' },
    ],
    [
      { etiqueta: '%15', valor: formatearPesos(result.baseCalculo) },
      { etiqueta: 'Proveedores', valor: formatearPesos(result.proveedores) },
    ],
    [
      { etiqueta: 'Gcia Ale', valor: formatearPesos(result.gananciaAle) },
      { etiqueta: '(-DÉBITO)', valor: formatearPesos(result.debitoDescontar) },
      { etiqueta: 'Horas', valor: exacto(input.horas), campo: 'horas' },
    ],
    [
      { etiqueta: 'Gcia Neta Ale', valor: formatearPesos(result.gananciaNetaAle), destacada: true },
    ],
  ];
  return bloques
    .map((bloque) => bloque.filter((fila) => !fila.campo || !omitir.includes(fila.campo)))
    .filter((bloque) => bloque.length > 0);
}

export function formatearFechaCierre(fecha: Date): string {
  return fecha.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Generates and downloads the PDF. jsPDF is imported lazily to keep it out of the page bundle. */
export async function descargarPdfCierre(
  input: CierreDiarioInput,
  result: CierreDiarioResult,
  fecha: Date,
  omitir: (keyof CierreDiarioInput)[] = [],
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const izquierda = 25;
  const derecha = 185;
  const fechaTexto = formatearFechaCierre(fecha);
  let y = 30;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('CIERRE DE CAJA', izquierda, y);
  doc.setFontSize(13);
  doc.text(`DÍA: ${fechaTexto}`, derecha, y, { align: 'right' });
  y += 5;
  doc.setLineWidth(0.6);
  doc.line(izquierda, y, derecha, y);
  y += 10;

  doc.setLineWidth(0.3);
  const bloques = construirBloquesCierre(input, result, omitir);
  bloques.forEach((bloque, indice) => {
    bloque.forEach((fila) => {
      doc.setFont('helvetica', fila.destacada ? 'bold' : 'normal');
      doc.setFontSize(fila.destacada ? 14 : 12);
      doc.text(fila.etiqueta, izquierda, y);
      doc.text(fila.valor, derecha, y, { align: 'right' });
      y += 8;
    });
    if (indice < bloques.length - 1) {
      doc.line(izquierda, y - 4, derecha, y - 4);
      y += 4;
    }
  });

  const [dia, mes, anio] = fechaTexto.split('/');
  doc.save(`cierre-${anio}-${mes}-${dia}.pdf`);
}
