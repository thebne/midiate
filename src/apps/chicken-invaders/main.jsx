import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import Button from '@material-ui/core/Button'
import ToggleButton from '@material-ui/lab/ToggleButton'
import ToggleButtonGroup from '@material-ui/lab/ToggleButtonGroup'
import { Note, Midi } from '@tonaljs/tonal'
import { useNotes } from '../../api/notes'
import { detect } from '../../api/chords'
import { useMic } from '../../api/mic'
import Piano from '../../gadgets/piano'
import useSendNotes from '../../gadgets/piano/useSendNotes'
import Page from '../../ui/page'
import { isTouch, isPhone } from '../../utils/device'
import Chicken from './chicken'
import styles from './style.module.css'

// pixels per millisecond
const ENEMY_SPEED = .036
// on short screens they're slower, so there's always time to think
const MIN_FALL_MS = 14000
const ENEMY_START_Y = -80
const LASER_DURATION = 200
const FEATHER_COUNT = 9
// chicken and its label
const ENEMY_HEIGHT = isPhone ? 72 : 100
const COMBO_TIMEOUT = 1500

// Game modes
const MODES = {
  notes: {
    name: 'Notes',
    description: 'Play the note under each chicken before it lands on your piano.',
    spawnInterval: 2200,
  },
  triads: {
    name: 'Triads',
    description: 'Play the chord under each chicken before it lands on your piano. Three notes each.',
    spawnInterval: 3500,
  },
  complex: {
    name: 'Sevenths',
    description: 'Play the chord under each chicken before it lands on your piano. Sevenths and beyond.',
    spawnInterval: 4500,
  },
}

// Chord definitions for each mode
const TRIAD_CHORDS = ['C', 'Cm', 'D', 'Dm', 'E', 'Em', 'F', 'Fm', 'G', 'Gm', 'A', 'Am', 'B', 'Bm']
const COMPLEX_CHORDS = ['Cmaj7', 'Cm7', 'C7', 'Dm7', 'D7', 'Em7', 'E7', 'Fmaj7', 'Fm7', 'G7', 'Am7', 'A7', 'Bm7b5']

// Available notes (C3 to C5)
const AVAILABLE_NOTES = []
for (let midi = 48; midi <= 72; midi++) {
  AVAILABLE_NOTES.push(Note.fromMidi(midi))
}

const getRandomNote = () => AVAILABLE_NOTES[Math.floor(Math.random() * AVAILABLE_NOTES.length)]
const getRandomTriad = () => TRIAD_CHORDS[Math.floor(Math.random() * TRIAD_CHORDS.length)]
const getRandomComplexChord = () => COMPLEX_CHORDS[Math.floor(Math.random() * COMPLEX_CHORDS.length)]

// Format note: uppercase letter, lowercase flat (e.g., "Bb" not "BB")
const formatNote = (note) => {
  const pitch = Note.pitchClass(note)
  if (pitch.length === 1) return pitch.toUpperCase()
  return pitch[0].toUpperCase() + pitch.slice(1).toLowerCase()
}

// Format chord name for display
const formatChord = (chord) => {
  // Replace 'M' with 'maj' for clarity, handle flats
  return chord
    .replace(/^([A-G])b/, (_, letter) => letter + 'b')
    .replace(/^([A-G])#/, (_, letter) => letter + '#')
}

// Normalize chord name for comparison
const normalizeChord = (chord) => {
  return chord
    .replace('maj7', 'M7')
    .replace('Maj7', 'M7')
    .replace('major', '')
    .replace('Major', '')
    .replace('minor', 'm')
    .replace('min', 'm')
    .replace('M', '') // Remove M for major (Chord.detect returns CM for C major)
    .trim()
}

// Check if two chords match (handles inversions and enharmonic equivalents)
const chordsMatch = (detected, target) => {
  const normDetected = normalizeChord(detected).toLowerCase()
  const normTarget = normalizeChord(target).toLowerCase()

  // Direct match
  if (normDetected === normTarget) return true

  // Check without bass note (for inversions like C/E)
  const detectedRoot = normDetected.split('/')[0]
  const targetRoot = normTarget.split('/')[0]
  if (detectedRoot === targetRoot) return true

  // Handle enharmonic equivalents (Db = C#, etc.)
  const enharmonics = {
    'db': 'c#', 'c#': 'db',
    'eb': 'd#', 'd#': 'eb',
    'gb': 'f#', 'f#': 'gb',
    'ab': 'g#', 'g#': 'ab',
    'bb': 'a#', 'a#': 'bb',
  }

  // Try enharmonic match
  for (const [from, to] of Object.entries(enharmonics)) {
    if (detectedRoot.startsWith(from) && targetRoot.startsWith(to)) {
      const detectedSuffix = detectedRoot.slice(from.length)
      const targetSuffix = targetRoot.slice(to.length)
      if (detectedSuffix === targetSuffix) return true
    }
  }

  return false
}

// the displayed part of the piano, by the available width
const getPiano = (width, height) => {
  const [start, end] = isTouch && width < 1100 ? ['C4', 'B5'] : ['A0', 'C8']
  const whites = countWhites(Midi.toMidi(start), Midi.toMidi(end) + 1)
  const keyWidth = width / whites
  return { start, end, keyWidth, height: Math.round(Math.min(keyWidth * 6.2, height * .36)) }
}

const isWhite = midi => ![1, 3, 6, 8, 10].includes(midi % 12)

// from start, up to and not including end
const countWhites = (start, end) => {
  let count = 0
  for (let midi = start; midi < end; midi++) {
    count += isWhite(midi)
  }
  return count
}

const getKeyX = (note, piano) => {
  const start = Midi.toMidi(piano.start)
  const end = Midi.toMidi(piano.end)
  // the same note in another octave, if it's outside of the displayed part
  let midi = Midi.toMidi(note)
  while (midi < start) midi += 12
  while (midi > end) midi -= 12
  return (countWhites(start, midi) + (isWhite(midi) ? .5 : 0)) * piano.keyWidth
}

// memoized, because the game renders on every frame
const GamePiano = React.memo(function GamePiano({ start, end }) {
  const notes = useNotes()
  const sendNotes = useSendNotes()
  const classNames = useMemo(() =>
    Object.fromEntries(notes.map(n => [n, 'pressed']))
  , [notes])
  return (
    <div className={styles.piano}>
      <Piano startNote={start} endNote={end} classNames={classNames} {...sendNotes} />
    </div>
  )
})

export default function ChickenInvaders() {
  const notes = useNotes()
  const { active: isMicActive } = useMic()
  const [gameState, setGameState] = useState('start')
  const [gameMode, setGameMode] = useState('notes')
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [maxCombo, setMaxCombo] = useState(0)
  const [enemies, setEnemies] = useState([])
  const [lasers, setLasers] = useState([])
  const [particles, setParticles] = useState([])
  const [scorePopups, setScorePopups] = useState([])
  const [endReason, setEndReason] = useState('')
  const containerRef = useRef(null)
  const gameLoopRef = useRef(null)
  const spawnIntervalRef = useRef(null)
  const comboTimeoutRef = useRef(null)
  const lastNotesRef = useRef([])
  const lastChordsRef = useRef([])
  const [dimensions, setDimensions] = useState({ width: 800, height: 600 })

  // Detect chords from currently pressed notes
  const detectedChords = useMemo(() => {
    if (gameMode === 'notes' || notes.length === 0) return []
    return detect(notes)
  }, [notes, gameMode])

  // Track container dimensions
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        })
      }
    }
    updateDimensions()
    window.addEventListener('resize', updateDimensions)
    return () => window.removeEventListener('resize', updateDimensions)
  }, [])

  const piano = useMemo(() => getPiano(dimensions.width, dimensions.height), [dimensions])

  const spawnParticles = useCallback((x, y) => {
    const newParticles = Array.from({ length: FEATHER_COUNT }, (_, i) => {
      const angle = (i / FEATHER_COUNT) * Math.PI * 2
      const velocity = 50 + Math.random() * 100
      return {
        id: Date.now() + i + Math.random(),
        x,
        y,
        tx: Math.cos(angle) * velocity,
        ty: Math.sin(angle) * velocity,
        turn: Math.random() * 720 - 360,
      }
    })
    setParticles(prev => [...prev, ...newParticles])
    setTimeout(() => {
      setParticles(prev => prev.filter(p => !newParticles.find(np => np.id === p.id)))
    }, 600)
  }, [])

  const spawnScorePopup = useCallback((x, y, points) => {
    const id = Date.now() + Math.random()
    setScorePopups(prev => [...prev, { id, x, y, points }])
    setTimeout(() => {
      setScorePopups(prev => prev.filter(p => p.id !== id))
    }, 800)
  }, [])

  const startGame = useCallback((mode = gameMode) => {
    setGameMode(mode)
    setGameState('playing')
    setScore(0)
    setCombo(0)
    setMaxCombo(0)
    setEnemies([])
    setLasers([])
    setParticles([])
    setScorePopups([])
    lastNotesRef.current = []
    lastChordsRef.current = []
  }, [gameMode])

  const endGame = useCallback((reason) => {
    setEndReason(reason)
    setGameState('gameover')
    if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current)
    if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current)
    if (comboTimeoutRef.current) clearTimeout(comboTimeoutRef.current)
  }, [])

  // the microphone might mishear, so it's more forgiving
  const onMistake = useCallback(reason => {
    if (isMicActive) {
      setCombo(0)
    } else {
      endGame(reason)
    }
  }, [isMicActive, endGame])

  // Spawn enemies based on game mode
  useEffect(() => {
    if (gameState !== 'playing') return

    const spawnEnemy = () => {
      const margin = 60
      let target, type

      if (gameMode === 'notes') {
        target = getRandomNote()
        type = 'note'
      } else if (gameMode === 'triads') {
        target = getRandomTriad()
        type = 'chord'
      } else {
        target = getRandomComplexChord()
        type = 'chord'
      }

      const getX = () => Math.random() * (dimensions.width - margin * 2) + margin
      setEnemies(prev => {
        // not on top of the previous one
        const last = prev[prev.length - 1]
        let x = getX()
        for (let i = 0; last && Math.abs(x - last.x) < 90 && i < 10; i++) {
          x = getX()
        }
        return [...prev, { id: Date.now() + Math.random(), target, type, x, y: ENEMY_START_Y }]
      })
    }

    const spawnInterval = MODES[gameMode].spawnInterval
    const initialTimeout = setTimeout(spawnEnemy, 300)
    spawnIntervalRef.current = setInterval(spawnEnemy, spawnInterval)

    return () => {
      clearTimeout(initialTimeout)
      if (spawnIntervalRef.current) clearInterval(spawnIntervalRef.current)
    }
  }, [gameState, gameMode, dimensions.width])

  // Game loop
  useEffect(() => {
    if (gameState !== 'playing') return

    const landingY = dimensions.height - piano.height - ENEMY_HEIGHT
    const speed = Math.min(ENEMY_SPEED, (landingY - ENEMY_START_Y) / MIN_FALL_MS)
    let previous = null
    const gameLoop = now => {
      // by time, because some screens refresh twice as fast. it stops when the page is
      // hidden, so don't jump when it's back
      const elapsed = previous === null ? 0 : Math.min(now - previous, 100)
      previous = now
      setEnemies(prev => {
        const updated = prev.map(e => ({ ...e, y: e.y + speed * elapsed }))
        if (updated.some(e => e.y > landingY)) {
          endGame('A chicken landed on your piano.')
          return prev
        }
        return updated
      })
      gameLoopRef.current = requestAnimationFrame(gameLoop)
    }

    gameLoopRef.current = requestAnimationFrame(gameLoop)
    return () => {
      if (gameLoopRef.current) cancelAnimationFrame(gameLoopRef.current)
    }
  }, [gameState, endGame, dimensions.height, piano.height])

  // Helper to hit an enemy
  const hitEnemy = useCallback((targetEnemy, playedNotes, bonusMultiplier = 1) => {
    // shoot from every played key
    const laserId = Date.now() + Math.random()
    setLasers(prev => [...prev, ...playedNotes.map(note => ({
      id: laserId,
      note,
      startX: getKeyX(note, piano),
      startY: dimensions.height - piano.height,
      endX: targetEnemy.x,
      endY: targetEnemy.y + 40,
    }))])

    setTimeout(() => {
      setLasers(prev => prev.filter(l => l.id !== laserId))
    }, LASER_DURATION)

    // Particles and effects
    spawnParticles(targetEnemy.x, targetEnemy.y + 20)

    // Update combo
    if (comboTimeoutRef.current) clearTimeout(comboTimeoutRef.current)
    setCombo(prev => {
      const newCombo = prev + 1
      setMaxCombo(max => Math.max(max, newCombo))
      return newCombo
    })
    comboTimeoutRef.current = setTimeout(() => setCombo(0), COMBO_TIMEOUT)

    // Calculate points (chords worth more)
    const basePoints = targetEnemy.type === 'chord' ? 200 : 100
    const points = (basePoints + (combo * 50)) * bonusMultiplier
    spawnScorePopup(targetEnemy.x, targetEnemy.y, Math.round(points))
    setScore(prev => prev + Math.round(points))

    // Remove enemy
    setEnemies(prev => prev.filter(e => e.id !== targetEnemy.id))
  }, [piano, dimensions.height, combo, spawnParticles, spawnScorePopup])

  // Handle note input (notes mode)
  useEffect(() => {
    if (gameState !== 'playing' || gameMode !== 'notes') return
    if (notes.length === 0) return

    const newNotes = notes.filter(n => !lastNotesRef.current.includes(n))
    lastNotesRef.current = [...notes]

    if (newNotes.length === 0) return

    newNotes.forEach(playedNote => {
      const playedPitch = Note.pitchClass(playedNote)

      // Find all matching enemies (note type only)
      const matchingEnemies = enemies.filter(e =>
        e.type === 'note' && Note.pitchClass(e.target) === playedPitch
      )

      if (matchingEnemies.length > 0) {
        // Pick a random one from matching enemies
        const targetEnemy = matchingEnemies[Math.floor(Math.random() * matchingEnemies.length)]
        hitEnemy(targetEnemy, [playedNote])
      } else {
        onMistake(`You played ${formatNote(playedNote)}, and no chicken asked for it.`)
      }
    })
  }, [notes, enemies, gameState, gameMode, onMistake, hitEnemy])

  // Handle chord input (triads and complex modes)
  useEffect(() => {
    if (gameState !== 'playing' || gameMode === 'notes') return
    if (detectedChords.length === 0) {
      lastChordsRef.current = []
      return
    }

    // Only process if we have enough notes for the mode
    const minNotes = gameMode === 'triads' ? 3 : 3
    if (notes.length < minNotes) {
      lastChordsRef.current = [...detectedChords]
      return
    }

    // Check if this is a new chord (different from last detected)
    const isNewChord = detectedChords.length > 0 &&
      (lastChordsRef.current.length === 0 ||
       detectedChords[0] !== lastChordsRef.current[0])

    if (!isNewChord) {
      return
    }

    // Find matching enemy for any detected chord
    let foundMatch = false
    for (const detectedChord of detectedChords) {
      const matchingEnemies = enemies.filter(e => {
        if (e.type !== 'chord') return false
        return chordsMatch(detectedChord, e.target)
      })

      if (matchingEnemies.length > 0) {
        const targetEnemy = matchingEnemies[Math.floor(Math.random() * matchingEnemies.length)]
        hitEnemy(targetEnemy, notes, gameMode === 'complex' ? 1.5 : 1)
        foundMatch = true
        lastChordsRef.current = [...detectedChords]
        return
      }
    }

    // Wrong chord - only end game if there are enemies on screen
    if (!foundMatch && enemies.some(e => e.type === 'chord')) {
      onMistake(`You played ${detectedChords[0]}, and no chicken asked for it.`)
    }

    lastChordsRef.current = [...detectedChords]
  }, [detectedChords, enemies, gameState, gameMode, notes, onMistake, hitEnemy])

  // Laser geometry
  const getLaserStyle = (laser) => {
    const dx = laser.endX - laser.startX
    const dy = laser.endY - laser.startY
    const length = Math.sqrt(dx * dx + dy * dy)
    const angle = Math.atan2(dy, dx) * (180 / Math.PI) - 90

    return {
      left: laser.startX,
      top: laser.startY,
      height: length,
      transform: `rotate(${angle}deg)`,
    }
  }

  const isPlaying = gameState === 'playing'
  const points = `${score.toLocaleString('en')} ${score === 1 ? 'point' : 'points'}`

  return (
    <Page
      caption={isPlaying
        ? <>
            {points}
            {combo > 1 && <span className={styles.combo}>{combo} in a row</span>}
          </>
        : 'Defend your piano'}
      actions={isPlaying
        ? <Button onClick={() => setGameState('start')}>Stop</Button>
        : <ToggleButtonGroup exclusive aria-label="Difficulty" value={gameMode}
            onChange={(e, mode) => {
              // null means the selected button was clicked again
              if (mode !== null) {
                setGameMode(mode)
                setGameState('start')
              }
            }}>
            {Object.entries(MODES).map(([key, mode]) => (
              <ToggleButton key={key} value={key}>{mode.name}</ToggleButton>
            ))}
          </ToggleButtonGroup>}
    >
      <div className={styles.game} ref={containerRef}
        style={{'--key-w': `${piano.keyWidth}px`, '--piano-h': `${piano.height}px`}}>
        {isPlaying && enemies.map(enemy => (
          <div key={enemy.id} className={styles.enemy}
            style={{translate: `${enemy.x}px ${enemy.y}px`}}>
            <Chicken className={styles.chicken} />
            {enemy.type === 'chord' ? formatChord(enemy.target) : formatNote(enemy.target)}
          </div>
        ))}

        {lasers.map(laser => (
          <div key={laser.id + laser.note} className={styles.shot} style={getLaserStyle(laser)} />
        ))}

        {particles.map(p => (
          <div key={p.id} className={styles.feather}
            style={{
              left: p.x,
              top: p.y,
              '--tx': `${p.tx}px`,
              '--ty': `${p.ty}px`,
              '--turn': `${p.turn}deg`,
            }} />
        ))}

        {scorePopups.map(popup => (
          <div key={popup.id} className={styles.points} style={{left: popup.x, top: popup.y}}>
            +{popup.points}
          </div>
        ))}

        {gameState === 'start' && (
          <div className={styles.screen}>
            <Chicken className={styles.chicken} />
            <h2>C-hicken Invaders</h2>
            <p>{MODES[gameMode].description}{' '}
              {isMicActive ? 'A wrong note ends your streak.' : 'One mistake ends the game.'}</p>
            <Button variant="contained" color="primary" onClick={() => startGame(gameMode)}>
              Start
            </Button>
          </div>
        )}

        {gameState === 'gameover' && (
          <div className={styles.screen}>
            <h2>{points}</h2>
            <p>
              {endReason}
              {maxCombo > 1 && ` Your best streak was ${maxCombo} in a row.`}
            </p>
            <Button variant="contained" color="primary" onClick={() => startGame(gameMode)}>
              Play again
            </Button>
          </div>
        )}

        <GamePiano start={piano.start} end={piano.end} />
      </div>
    </Page>
  )
}
