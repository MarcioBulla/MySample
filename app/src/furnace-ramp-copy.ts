export function furnaceRampCopy(t: (key: string) => string) {
  return {
    furnaceRamp: t('Rampa de forno'),
    rampAmbient: t('Temperatura ambiente (°C)'),
    rampRelativeTime: t('Tempo relativo'),
    rampTime: t('Tempo absoluto'),
    rampTimeAxis: t('Tempo (hh:mm:ss)'),
    rampTimeHint: t('Alterar o tempo absoluto move apenas este vértice. A tabela é reordenada por tempo.'),
    rampRelativeHint: t('Ao editar o intervalo, este vértice e os seguintes são deslocados juntos, preservando a ordem.'),
    rampRateHint: t('Ao editar a taxa, a duração é calculada pelas temperaturas e arredondada para segundos. Os tempos relativos dos vértices seguintes são preservados e seus tempos absolutos são ajustados. O resfriamento é calculado automaticamente. Para criar um patamar, defina o tempo.'),
    rampUnit: t('Unidade de temperatura'),
    rampRate: t('Taxa (°C/min)'),
    rampRateInvalid: t('Informe as duas temperaturas e uma taxa válida. Para um patamar, defina o tempo.'),
    rampTemperature: t('Temperatura (°C)'),
    hideVertices: t('Ocultar vértices'),
    showVertices: t('Mostrar vértices'),
    rampAdd: t('Adicionar vértice'),
    rampRemove: t('Remover vértice'),
    rampInvalid: t('Informe tempos crescentes em HH:MM:SS e temperaturas válidas.'),
    rampEmpty: t('Informe pelo menos dois vértices para exibir o gráfico.'),
  };
}
