for spec in "push ahead:.tmp/hub/man-balance-push-mxmiut2u/drill-" "push paces:.tmp/hub/man-balance-push-mxmiut2u/drill-paces-" "push swerve:.tmp/hub/man-balance-push-mxmiut2u/drill-balance-" "feet swerve:.tmp/hub/man-balance-feet-mxkcymzr/drill-" "feet ahead:.tmp/hub/man-balance-feet-mxkcymzr/drill-ahead-" "feet paces:.tmp/hub/man-balance-feet-mxkcymzr/drill-paces-"; do
  n=${spec%%:*}; pre=${spec#*:}; echo "== $n"
  for k in fa67d825ba4b cda99f0e5bb7 a4cda5c59c0d; do echo "-- $k"; node .tmp/walk/bypace.mjs ${pre}$k.json | grep -E "^(0\.5|1\.2 |1\.6 |0\.4|0\.8|all)" | sed -E 's/miss [^ ]+  //; s/kneeMost [^ ]+  //; s/ankle [^ ]+  //; s/±[0-9.]+\(([0-9]+)\)//g' | cut -c1-200; done
done
