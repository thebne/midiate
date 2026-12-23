// "acoustic_grand_piano" to "Acoustic grand piano"
export const getInstrumentName = type => {
  const name = type.replace(/_/g, ' ')
  return name[0].toUpperCase() + name.slice(1)
}

export const formatTranspose = tones =>
  !tones ? 'Off' : `${tones > 0 ? '+' : '−'}${Math.abs(tones)} ${Math.abs(tones) === 1 ? 'tone' : 'tones'}`
