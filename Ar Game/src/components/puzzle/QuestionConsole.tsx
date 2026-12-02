import { HMDGuidancePanel } from './HMDGuidancePanel'

interface QuestionConsoleProps {
  roomIndex: number
}

export function QuestionConsole({ roomIndex }: QuestionConsoleProps) {
  return <HMDGuidancePanel roomIndex={roomIndex} />
}
