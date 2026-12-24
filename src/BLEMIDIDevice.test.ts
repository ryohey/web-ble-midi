/**
 * @jest-environment jsdom
 */
import { BLEMIDIDevice } from "./BLEMIDIDevice"

const createBluetoothDevice = () => {
  const characteristic = Object.assign(new EventTarget(), {
    value: null as DataView | null,
    startNotifications: async () => characteristic,
    stopNotifications: async () => characteristic,
  })
  const gatt = {
    connected: false,
    connect: async () => {
      gatt.connected = true
      return gatt
    },
    disconnect: () => {
      gatt.connected = false
      device.dispatchEvent(new Event("gattserverdisconnected"))
    },
    // browsers keep the same characteristic while the page is open
    getPrimaryService: async () => ({
      getCharacteristic: async () => characteristic,
    }),
  }
  const device = Object.assign(new EventTarget(), { id: "keyboard", gatt })

  return {
    device: device as unknown as BluetoothDevice,
    loseConnection: gatt.disconnect,
    pressKey: () => {
      characteristic.value = new DataView(
        new Uint8Array([0x80, 0x80, 0x90, 60, 100]).buffer,
      )
      characteristic.dispatchEvent(new Event("characteristicvaluechanged"))
    },
  }
}

describe("BLEMIDIDevice", () => {
  it("sends each message once after connecting again", async () => {
    const { device, pressKey } = createBluetoothDevice()
    const midiDevice = new BLEMIDIDevice(device)
    const listener = jest.fn()
    midiDevice.addEventListener("midimessage", listener)

    await midiDevice.connect()
    midiDevice.disconnect()
    pressKey()
    expect(listener).toHaveBeenCalledTimes(0)

    await midiDevice.connect()
    pressKey()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it("sends each message once after the connection was lost", async () => {
    const { device, loseConnection, pressKey } = createBluetoothDevice()
    const midiDevice = new BLEMIDIDevice(device)
    const listener = jest.fn()
    midiDevice.addEventListener("midimessage", listener)

    await midiDevice.connect()
    loseConnection()
    await midiDevice.connect()
    pressKey()
    expect(listener).toHaveBeenCalledTimes(1)
  })
})
