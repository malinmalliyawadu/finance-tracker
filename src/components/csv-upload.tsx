'use client'

import { useActionState, useRef, useState } from 'react'

import { importStatement, type ImportState } from '../app/actions.ts'
import { fullDate, plural } from '../lib/format.ts'
import { Icon } from './icons.tsx'

const INITIAL: ImportState = { status: 'idle' }

/**
 * Statement upload.
 *
 * The alternative was scp-ing a file onto the server every month, which is the
 * kind of friction that means the import quietly stops happening — and a
 * missing statement understates spending rather than failing, because the
 * payment settling those purchases is excluded either way.
 */
export function CsvUpload() {
  const [state, submit, pending] = useActionState(importStatement, INITIAL)
  const [filename, setFilename] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const choose = (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    if (inputRef.current) {
      const transfer = new DataTransfer()
      transfer.items.add(file)
      inputRef.current.files = transfer.files
    }
    setFilename(file.name)
  }

  return (
    <form action={submit} ref={formRef} className="upload">
      <div
        className={`dropzone${dragging ? ' is-dragging' : ''}${pending ? ' is-busy' : ''}`}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault()
          setDragging(false)
          choose(event.dataTransfer.files)
        }}
      >
        <input
          ref={inputRef}
          id="file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          className="visually-hidden"
          onChange={(event) => choose(event.target.files)}
        />

        <label htmlFor="file" className="dropzone-label">
          <Icon name="upload" size={18} />
          <span>
            <strong>{filename ?? 'Drop the statement CSV here'}</strong>
            <small>{filename ? 'Ready to import' : 'or choose a file'}</small>
          </span>
        </label>

        <button className="btn btn-primary btn-sm" type="submit" disabled={pending || !filename}>
          {pending ? 'Importing…' : 'Import statement'}
        </button>
      </div>

      {state.status === 'error' && (
        <div className="callout callout-alert" role="alert">
          <Icon name="alert" size={18} />
          <div>
            <strong>That file could not be imported.</strong> {state.message}
          </div>
        </div>
      )}

      {state.status === 'done' && (
        <div className="callout callout-ok" role="status">
          <Icon name="check" size={18} />
          <div>
            <strong>
              {state.inserted === 0
                ? 'Already up to date.'
                : `Imported ${plural(state.inserted, 'transaction')}.`}
            </strong>{' '}
            {state.filename} held {plural(state.rowsInFile, 'row')} covering{' '}
            {fullDate(state.from)} to {fullDate(state.to)}
            {state.alreadyPresent > 0 && `, of which ${state.alreadyPresent} were already here`}.
            Everything is reclassified: {(state.coverage * 100).toFixed(2)}% categorised
            {state.unmatched > 0 && `, ${state.unmatched} still unmatched`}.
          </div>
        </div>
      )}
    </form>
  )
}
