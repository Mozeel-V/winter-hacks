import {Shelters} from './Shelters';
import {Missions} from './Missions';

export function OperatorHome() {
  return (
    <div>
      <Shelters operatorView />
      <div className="page-shell" style={{paddingTop: 0}}>
        <Missions />
      </div>
    </div>
  );
}
