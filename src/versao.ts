/** Versão instalada nesta build. A cada publicação, atualize a versão e o texto curto de novidades. */

export const VERSAO_APP = '1.5.1'

export const NOVIDADES_APP =
  'Correção das notificações no celular: a inscrição push é renovada quando o servidor a recusou.'

export type InfoVersao = {
  versao: string
  buildId: string
  novidades: string
  publicadoEm?: string
}

export function haNovaVersao(
  instalada: Pick<InfoVersao, 'versao' | 'buildId'>,
  publicada: Pick<InfoVersao, 'versao' | 'buildId'> | null | undefined,
): boolean {
  if (!publicada) return false
  return publicada.versao !== instalada.versao || publicada.buildId !== instalada.buildId
}
