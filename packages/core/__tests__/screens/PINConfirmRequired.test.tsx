import { act, fireEvent, render } from '@testing-library/react-native'
import React from 'react'
import { container } from 'tsyringe'

import { ContainerProvider } from '../../src/container-api'
import { MainContainer } from '../../src/container-impl'
import * as authModule from '../../src/contexts/auth'
import { AuthContext } from '../../src/contexts/auth'
import { StoreProvider, defaultState } from '../../src/contexts/store'
import PINChange from '../../src/screens/PINChange'
import PINCreate from '../../src/screens/PINCreate'
import { testIdWithKey } from '../../src/utils/testable'
import authContext from '../contexts/auth'

// A new PIN is set only when the second box repeats it exactly. An empty or partly filled second box is refused with
// the existing "PINs do not match" message, so a mistyped first PIN can't become the wallet's PIN.
const PIN = '849271'
// Tests render translation keys: this is the existing "PINs do not match" string, no new words.
const MISMATCH = 'PINCreate.PINsDoNotMatch'

describe('Create PIN needs the second box to match', () => {
  const renderCreate = (setPIN: jest.Mock) => {
    const main = new MainContainer(container.createChildContainer()).init()
    return render(
      <ContainerProvider value={main}>
        <StoreProvider initialState={{ ...defaultState }}>
          <AuthContext.Provider value={{ ...authContext, setPIN } as any}>
            <PINCreate route={{} as any} navigation={jest.fn() as any} setAuthenticated={jest.fn()} explainedStatus />
          </AuthContext.Provider>
        </StoreProvider>
      </ContainerProvider>
    )
  }

  const createWith = async (second: string) => {
    const setPIN = jest.fn().mockResolvedValue(undefined)
    const tree = renderCreate(setPIN)
    await act(async () => {
      fireEvent.changeText(tree.getByTestId(testIdWithKey('EnterPIN')), PIN)
      if (second) fireEvent.changeText(tree.getByTestId(testIdWithKey('ReenterPIN')), second)
    })
    await act(async () => {
      fireEvent.press(tree.getByTestId(testIdWithKey('CreatePIN')))
    })
    return { setPIN, tree }
  }

  test('an empty second box sets no PIN and says the PINs do not match', async () => {
    const { setPIN, tree } = await createWith('')
    expect(setPIN).not.toHaveBeenCalled()
    expect(tree.getByText(MISMATCH)).toBeTruthy()
  })

  test('a partly filled second box sets no PIN and says the PINs do not match', async () => {
    const { setPIN, tree } = await createWith(PIN.slice(0, 3))
    expect(setPIN).not.toHaveBeenCalled()
    expect(tree.getByText(MISMATCH)).toBeTruthy()
  })

  test('control: a matching second box sets the PIN', async () => {
    const { setPIN, tree } = await createWith(PIN)
    expect(setPIN).toHaveBeenCalledWith(PIN)
    expect(tree.queryByText(MISMATCH)).toBeNull()
  })
})

describe('Change PIN needs the second box to match', () => {
  const checkWalletPIN = jest.fn()
  const rekeyWallet = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    checkWalletPIN.mockResolvedValue(true)
    rekeyWallet.mockResolvedValue(true)
    jest.spyOn(authModule, 'useAuth').mockReturnValue({ checkWalletPIN, rekeyWallet } as any)
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  const changeWith = async (second: string) => {
    const main = new MainContainer(container.createChildContainer()).init()
    const tree = render(
      <ContainerProvider value={main}>
        <StoreProvider initialState={{ ...defaultState }}>
          <PINChange route={{} as any} navigation={{ navigate: jest.fn() } as any} />
        </StoreProvider>
      </ContainerProvider>
    )
    await act(async () => {
      fireEvent.changeText(tree.getByTestId(testIdWithKey('EnterOldPIN')), '123456')
      fireEvent.changeText(tree.getByTestId(testIdWithKey('EnterPIN')), PIN)
      if (second) fireEvent.changeText(tree.getByTestId(testIdWithKey('ReenterPIN')), second)
    })
    // Submitting from the new PIN's first box is a real path: that box also calls the change on submit.
    await act(async () => {
      fireEvent(tree.getByTestId(testIdWithKey('EnterPIN')), 'submitEditing')
    })
    return tree
  }

  test('an empty second box changes nothing and says the PINs do not match', async () => {
    const tree = await changeWith('')
    expect(rekeyWallet).not.toHaveBeenCalled()
    expect(tree.getByText(MISMATCH)).toBeTruthy()
  })

  test('control: a matching second box changes the PIN', async () => {
    await changeWith(PIN)
    expect(rekeyWallet).toHaveBeenCalledWith(expect.anything(), '123456', PIN, expect.any(Boolean))
  })
})
