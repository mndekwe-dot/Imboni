import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderWithRouter, screen, fireEvent, waitFor, within } from '../../test/test-utils'
import { DosSettings } from './DosSettings'
import {
  getSchoolConfig, updateSchoolConfig, getSchoolSettings, updateSchoolSettings,
  getSubjects, createSubject, getDosRooms, createDosRoom, deleteDosRoom,
} from '../../api/dos'

vi.mock('../../api/dos', () => ({
  getSchoolConfig: vi.fn(),
  updateSchoolConfig: vi.fn(),
  getSchoolSettings: vi.fn(),
  updateSchoolSettings: vi.fn(),
  getSubjects: vi.fn(),
  createSubject: vi.fn(),
  updateSubject: vi.fn(),
  deleteSubject: vi.fn(),
  renameSubjectCategory: vi.fn(),
  deleteSubjectCategory: vi.fn(),
  getDosRooms: vi.fn(),
  createDosRoom: vi.fn(),
  deleteDosRoom: vi.fn(),
}))

vi.mock('../../api/notifications', () => ({
  getNotifications: vi.fn().mockResolvedValue([]),
  markNotificationRead: vi.fn(),
}))

describe('DosSettings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSchoolSettings.mockResolvedValue({ timezone: 'Africa/Kigali', school_name: 'Imboni' })
    getSubjects.mockResolvedValue([])
    getDosRooms.mockResolvedValue([])
  })

  it('shows a loading state before the school config resolves', () => {
    getSchoolConfig.mockReturnValue(new Promise(() => {}))
    renderWithRouter(<DosSettings />)
    expect(screen.getByText('Loading…')).toBeInTheDocument()
  })

  it('shows the getting-started notice for an empty config', async () => {
    getSchoolConfig.mockResolvedValue([])
    renderWithRouter(<DosSettings />)
    // The page's notice and the structure editor's empty state both say it.
    await waitFor(() => expect(screen.getAllByText('Getting started').length).toBeGreaterThan(0))
  })

  it('adds a new section to the draft, and saves it only on Save', async () => {
    getSchoolConfig.mockResolvedValue([])
    updateSchoolConfig.mockResolvedValue([{ name: 'O-Level', years: [] }])
    renderWithRouter(<DosSettings />)
    await waitFor(() => expect(screen.getAllByText('Getting started').length).toBeGreaterThan(0))

    // The structure editor loads its own copy of the config, so it settles a
    // tick after the page does.
    fireEvent.change(await screen.findByPlaceholderText('e.g. O-Level'), { target: { value: 'O-Level' } })
    const sectionsCard = screen.getByText('Sections, Years & Classes').closest('.card')
    fireEvent.click(within(sectionsCard).getByRole('button', { name: /Add/ }))

    // Adding stages the change; it must not reach the server yet.
    await waitFor(() => expect(screen.getByText('Unsaved changes')).toBeInTheDocument())
    expect(updateSchoolConfig).not.toHaveBeenCalled()

    fireEvent.click(within(sectionsCard).getByRole('button', { name: /save changes/i }))
    await waitFor(() => expect(updateSchoolConfig)
      .toHaveBeenCalledWith([{ name: 'O-Level', years: [] }], { confirm: false }))
  })

  it('shows stat cards once sections exist', async () => {
    getSchoolConfig.mockResolvedValue([{ name: 'O-Level', years: [{ name: 'S1', streams: ['A', 'B'] }] }])
    renderWithRouter(<DosSettings />)
    await waitFor(() => expect(screen.getByText('Sections')).toBeInTheDocument())
    expect(screen.getAllByText('Year Groups').length).toBeGreaterThan(0)
    expect(screen.getByText('Stream Classes')).toBeInTheDocument()
  })

  it('adds a subject type and a new room', async () => {
    getSchoolConfig.mockResolvedValue([])
    createDosRoom.mockResolvedValue({ id: 1, name: 'Lab 1' })
    renderWithRouter(<DosSettings />)
    await waitFor(() => expect(screen.getByText('No subject types yet. Add one above.')).toBeInTheDocument())

    fireEvent.change(screen.getByPlaceholderText('e.g. Sciences'), { target: { value: 'Sciences' } })
    fireEvent.click(screen.getByRole('button', { name: /Add Type/ }))
    expect(screen.getByText('Sciences')).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('e.g. Lab 1, Room 12, Hall A'), { target: { value: 'Lab 1' } })
    const roomsCard = screen.getByText('Rooms & Venues').closest('.card')
    fireEvent.click(within(roomsCard).getByRole('button', { name: /Add/ }))

    await waitFor(() => expect(createDosRoom).toHaveBeenCalledWith('Lab 1', null))
    expect(await screen.findByText('Lab 1')).toBeInTheDocument()
  })

  it('saves the timezone setting', async () => {
    getSchoolConfig.mockResolvedValue([])
    updateSchoolSettings.mockResolvedValue({})
    /* The school is saved on Nairobi, NOT the page's own default (Kigali). That
       is what makes waiting for it mean something: Kigali is on screen from the
       first render, so waiting for it proved nothing, and a change made before
       the saved value arrived was overwritten by it. */
    getSchoolSettings.mockResolvedValue({ timezone: 'Africa/Nairobi', school_name: 'Imboni' })
    renderWithRouter(<DosSettings />)
    await waitFor(() => expect(screen.getByDisplayValue(/Africa\/Nairobi/)).toBeInTheDocument())

    fireEvent.change(screen.getByDisplayValue(/Africa\/Nairobi/), { target: { value: 'Africa/Kigali' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(updateSchoolSettings).toHaveBeenCalledWith({ timezone: 'Africa/Kigali' }))
  })
})

describe('DosSettings admissions switch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getSchoolSettings.mockResolvedValue({ timezone: 'Africa/Kigali', school_name: 'Imboni', hold_enrolment_until_deposit: false })
    getSubjects.mockResolvedValue([])
    getDosRooms.mockResolvedValue([])
    getSchoolConfig.mockResolvedValue([])
    updateSchoolSettings.mockResolvedValue({})
  })

  it('is off unless the school has turned it on', async () => {
    renderWithRouter(<DosSettings />)
    const box = await screen.findByRole('checkbox', { name: /Hold new students until the deposit is confirmed/ })
    expect(box).not.toBeChecked()
  })

  it('reflects a school that already holds new students', async () => {
    getSchoolSettings.mockResolvedValue({ timezone: 'Africa/Kigali', school_name: 'Imboni', hold_enrolment_until_deposit: true })
    renderWithRouter(<DosSettings />)
    const box = await screen.findByRole('checkbox', { name: /Hold new students until the deposit is confirmed/ })
    await waitFor(() => expect(box).toBeChecked())
  })

  it('saves the moment it is switched, with no Save button', async () => {
    renderWithRouter(<DosSettings />)
    const box = await screen.findByRole('checkbox', { name: /Hold new students until the deposit is confirmed/ })
    fireEvent.click(box)
    await waitFor(() => expect(updateSchoolSettings).toHaveBeenCalledWith({ hold_enrolment_until_deposit: true }))
    expect(await screen.findByText('Admissions setting saved.')).toBeInTheDocument()
  })

  it('puts the switch back and says why when the save fails', async () => {
    updateSchoolSettings.mockRejectedValue(new Error('server said no'))
    renderWithRouter(<DosSettings />)
    const box = await screen.findByRole('checkbox', { name: /Hold new students until the deposit is confirmed/ })
    fireEvent.click(box)
    await waitFor(() => expect(box).not.toBeChecked())
    expect(await screen.findByText(/server said no|Could not save the admissions setting/)).toBeInTheDocument()
  })
})
