import React from 'react'
import KeyboardHandler from './handlers/keyboardHandler'
import MicHandler from './handlers/micHandler'
import WebHandler from './handlers/webHandler'

export default function () {
  return (
    <React.Fragment>
      <WebHandler />		
      <KeyboardHandler />
      <MicHandler />
    </React.Fragment>
  )
}
