# Determination of Hall coefficient, carrier density and carrier mobility

## 1. Aim

To determine the Hall coefficient $R_H$, the doping type and density, the resistivity $\rho$, the carrier mobility $\mu$ and the band gap $E_g$ of a semiconductor sample.

## 2. Learning outcomes

After completing this experiment, you should be able to:

1. derive the Hall field from the semiclassical equation of motion;
2. distinguish the sign convention for electron and hole conduction;
3. determine $R_H$, carrier density, resistivity, and mobility from four-probe measurements;
4. remove misalignment and thermoelectric offsets by reversing both the current and the field;
5. recognise extrinsic and intrinsic conduction, and obtain a band gap from the intrinsic region;
6. explain why the Hall coefficient of a p-type sample can change sign on heating.

## 3. Physical background

Consider a rectangular wafer carrying current in the $+x$ direction while a magnetic flux density is applied along $+z$. A carrier with charge $q$ and drift velocity $\mathbf v_d$ experiences the Lorentz force

$$
\mathbf F_B=q(\mathbf v_d\times\mathbf B).
$$

The carriers initially deflect toward one side of the wafer. Charge accumulation produces a transverse Hall electric field $\mathbf E_H$. At steady state, the transverse force vanishes:

$$
q(\mathbf E_H+\mathbf v_d\times\mathbf B)=0.
$$

The Hall coefficient is defined by

$$
R_H=\frac{E_y}{J_xB_z}.
$$

For a specimen of thickness $t$, $V_H=E_yw$ and $J_x=I/(wt)$, giving

$$
R_H=\frac{V_Ht}{IB}.
$$

In the usual convention, $R_H<0$ indicates electron-dominated conduction (n-type), while $R_H>0$ indicates hole-dominated conduction (p-type). The sign must always be reported together with the chosen directions of $I$, $B$, and the voltage leads.

## 4. Single-carrier model

For one dominant carrier species with density $N$ and charge magnitude $e$,

$$
R_H=\frac{1}{qN}=
\begin{cases}
-\dfrac{1}{ne}, & \text{electrons},\\[6pt]
\dfrac{1}{pe}, & \text{holes}.
\end{cases}
$$

Thus the effective Hall density is

$$
N=\frac{1}{e|R_H|},
\qquad e=1.602176634\times10^{-19}\ \mathrm{C}.
$$

This is an effective Hall density. In real semiconductors, Hall factors, multiband conduction, compensation, degeneracy, and temperature dependence can make it differ from the chemical dopant concentration.

## 5. Resistivity and mobility

For longitudinal probe separation $L$, wafer width $w$, and thickness $t$,

$$
\rho=\frac{V_L}{I}\frac{wt}{L},
\qquad
\sigma=\frac{1}{\rho}.
$$

The Hall mobility is

$$
\mu_H=\frac{|R_H|}{\rho}.
$$

Use $R_H$ in $\mathrm{m^3\,C^{-1}}$, $N$ in $\mathrm{m^{-3}}$, $\rho$ in $\Omega\,\mathrm m$, and $\mu_H$ in $\mathrm{m^2\,V^{-1}\,s^{-1}}$. To report mobility in $\mathrm{cm^2\,V^{-1}\,s^{-1}}$, multiply the SI value by $10^4$.

## 6. Two carriers, temperature and the band gap

At any temperature both electrons and holes are present, with

$$
np=n_i^2,\qquad n_i\propto T^{3/2}\exp\!\left(-\frac{E_g}{2k_BT}\right).
$$

At low field the Hall coefficient of the mixture is

$$
R_H=\frac{p\mu_h^2-n\mu_e^2}{e(p\mu_h+n\mu_e)^2},\qquad
\frac1\rho=e(n\mu_e+p\mu_h).
$$

**Extrinsic region (low temperature).** Doping $N\gg n_i$ fixes the carrier density, so $R_H$ does not change with temperature and $N=1/(e|R_H|)$.

**Intrinsic region (high temperature).** Here $n\approx p\approx n_i\gg N$. Lattice scattering gives $\mu\propto T^{-3/2}$, which cancels the $T^{3/2}$ in $n_i$, leaving

$$
\ln\rho=\text{const}+\frac{E_g}{2k_B}\frac1T .
$$

A plot of $\ln(V_L/I)$ against $1000/T$ is therefore a straight line of slope $E_g/(2000\,k_B)$, with $k_B=8.617\times10^{-5}\ \mathrm{eV\,K^{-1}}$. The geometry only shifts the line; it does not change its slope.

**Sign reversal.** Electrons are more mobile than holes, so they dominate $R_H$ as soon as $n\mu_e^2>p\mu_h^2$. A p-type sample then shows a *negative* Hall coefficient although holes are still the majority. Always decide the doping type in the extrinsic region.

## 7. What the voltmeters really read

The Hall probes are never exactly opposite each other, and each contact acts as a small thermocouple:

$$
V_H^{\text{meas}}=\underbrace{\frac{R_HIB}{t}}_{\text{Hall}}+\underbrace{\alpha V_L}_{\text{misalignment}}+\underbrace{V_{th}}_{\text{thermal}} .
$$

| Term | Reverse $I$ | Reverse $B$ |
|---|---|---|
| Hall voltage | changes sign | changes sign |
| Misalignment | changes sign | unchanged |
| Thermal offset | unchanged | unchanged |

Only the Hall term survives the combination

$$
V_H=\frac{V(+I,+B)-V(+I,-B)-V(-I,+B)+V(-I,-B)}{4} .
$$

For the longitudinal voltage, reversing the current removes the thermal offset.

**Sign convention on this bench.** Positive current flows to the right ($+x$), a positive field points out of the page ($+z$), and $V_H=E_yw$ is the voltage of the *bottom* probe relative to the *top* probe. Electrons collect at the bottom, so an n-type sample gives a negative Hall voltage.

## 8. Procedure

1. Start with a **known sample** to learn the controls, then switch to an **unknown sample**.
2. Go to 80 K, where the sample is extrinsic. Choose a current and a field.
3. Set the direction of the current and of the field, and press **Record reading** for all four combinations. **Run all 4 polarities** goes through them for you.
4. Repeat at no fewer than three fields. Plot $V_H$ against $IB$ and save the fit to your record.
5. Check that 80 K is extrinsic: repeat one set at 90 or 100 K. The Hall signal should not change.
6. Raise the temperature in steps up to 500 K, recording a full set each time with a small field. Wait until the temperature has settled: the thermometer is on the stage, and the sample lags behind it.
7. On the plot of resistance against $1/T$, choose the range that is a straight line and save the fit.
8. Calculate $R_H$, $N$, $\rho$, $\mu$ and $E_g$ with uncertainties, and submit them.

Every reading you record goes to **Record Book → My record**. It can't be edited. If one is wrong, exclude it and give the reason.

### Choosing the settings

- **Current.** More current gives a larger signal but heats the sample above the stage temperature, by about 0.15 K for each milliwatt $I\,V_L$. The thermometer reads the stage, not the sample.
- **Field.** A large field gives a larger Hall voltage. When electrons and holes are both present it also raises the resistance (magnetoresistance), so use a small field when you want $\rho$.
- **Temperature range for $E_g$.** Too low, and the doping still contributes and the slope is wrong.

## 9. Worked example

Known sample n-Ge at 300 K, $I=1.0\ \mathrm{mA}$, $B=0.20\ \mathrm T$, $t=0.50\ \mathrm{mm}$:

| $I$ | $B$ | $V_H$ reading (mV) |
|:---:|:---:|---:|
| + | + | +1.53 |
| + | − | +11.47 |
| − | + | -1.29 |
| − | − | -11.23 |

The combination gives $V_H=-4.97\ \mathrm{mV}$, so

$$
R_H=\frac{V_Ht}{IB}=-1.24\times10^{-2}\ \mathrm{m^3\,C^{-1}},\qquad N=\frac1{e|R_H|}=5.03\times10^{20}\ \mathrm{m^{-3}} .
$$

With $V_L=127.6\ \mathrm{mV}$, $\rho=3.19\times10^{-2}\ \Omega\,\mathrm m$ and $\mu_H=0.39\ \mathrm{m^2\,V^{-1}\,s^{-1}}$.

**Look at the first reading alone.** It is *positive*, so one reading would have told you this n-type sample is p-type.

## 10. Uncertainty

For $R_H=(\text{slope})\,t$,

$$
\left(\frac{u_{R_H}}{R_H}\right)^2=\left(\frac{u_{\text{slope}}}{\text{slope}}\right)^2+\left(\frac{u_t}{t}\right)^2+\left(\frac{u_B}{B}\right)^2 .
$$

The thickness and the field calibration are each known to 1%. Repeating readings reduces the first term only.

In $\mu_H=|R_H|/\rho$ the thickness cancels, because both $R_H$ and $\rho$ are proportional to $t$. For $E_g$, also ask how much the slope changes when you move the start of the fit: that is often larger than the error of the fit itself.

## 11. Limits of this model

- Values for each material are rounded and typical, for teaching.
- The Hall factor is taken as 1, and lattice scattering ($\mu\propto T^{-3/2}$) is the only scattering.
- Dopants stay fully ionised down to 80 K (no freeze-out), and the gap does not change with temperature.

## 12. Check your understanding

1. Starting from $q(\mathbf E_H+\mathbf v_d\times\mathbf B)=0$, derive $R_H=1/(qN)$.
2. Use the table in section 7 to show that the four-way combination removes both offsets. What is left if you reverse only the field?
3. A p-type sample has $R_H<0$ at 450 K. Is it still p-type? Explain using the two-carrier expression.
4. Why does the mobility not affect the slope of $\ln\rho$ against $1/T$ in the intrinsic region? What would change if $\mu\propto T^{-5/2}$?
5. Why can thickness be wrong by 1% without affecting $\mu_H$?
6. At 80 K you double the current and $V_L/I$ falls or rises by 2%. What happened?
7. Why can the band gap of silicon not be measured on this bench, which stops at 500 K?
