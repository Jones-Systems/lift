// On iPhone and in tests the live 3D person is not there yet, so the places on the body are a list to tap.
import { PartList, type BodyPointProps } from './BodyParts';

export function BodyPoint({ onPoint, top }: BodyPointProps) { return <PartList onPoint={onPoint} top={top} />; }
