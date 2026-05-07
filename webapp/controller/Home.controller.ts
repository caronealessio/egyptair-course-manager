import Fragment from "sap/ui/core/Fragment";
import View from "sap/ui/core/mvc/View";
import JSONModel from "sap/ui/model/json/JSONModel";
import MessageBox from "sap/m/MessageBox";
import Input from "sap/m/Input";
import Dialog from "sap/m/Dialog";
import Button from "sap/m/Button";
import UI5Event from "sap/ui/base/Event";
import BaseController from "./BaseController";

/** Struttura dati di un singolo corso */
interface Course {
  id: string;
  title: string;
  description: string;
  duration: string;
  level: string;
  icon: string;
  category: string;
}

/** Mappa dei link Registra ai corsi corrispondenti */
const BUTTON_COURSE_MAP: Record<string, number> = {
  lnkRegister1: 0,
  lnkRegister2: 1,
  lnkRegister3: 2,
  lnkRegister4: 3
};

/** Elenco degli ID dei campi obbligatori del form */
const FORM_FIELD_IDS = ["inpFirstName", "inpLastName", "inpPhone", "inpEmail", "inpFiscalCode", "inpAddress"];

/**
 * @namespace egyptaircoursemanager.controller
 */
export default class Home extends BaseController {
  /** Istanza della dialog di registrazione (lazy-loaded) */
  private _oDialog: Dialog | undefined;

  public onInit(): void {
    // Inizializzazione del model con i 4 corsi disponibili
    const oCoursesModel = new JSONModel({
      items: [
        {
          id: "C001",
          title: "Sicurezza a Bordo",
          description:
            "Corso obbligatorio per tutto il personale navigante. Copre le procedure di evacuazione, gestione degli estintori e primo soccorso.",
          duration: "16 ore",
          level: "Base",
          icon: "sap-icon://shield",
          category: "Sicurezza"
        },
        {
          id: "C002",
          title: "Gestione delle Emergenze",
          description:
            "Addestramento avanzato sulle procedure di emergenza in volo e a terra, inclusi scenari critici e coordinamento CRM.",
          duration: "24 ore",
          level: "Avanzato",
          icon: "sap-icon://alert",
          category: "Emergenze"
        },
        {
          id: "C003",
          title: "Servizio Clienti Premium",
          description:
            "Tecniche di eccellenza per il servizio in cabina, gestione dei passeggeri speciali e protocolli di qualità EgyptAir.",
          duration: "12 ore",
          level: "Intermedio",
          icon: "sap-icon://customer",
          category: "Servizio"
        },
        {
          id: "C004",
          title: "Procedure Operative Standard",
          description:
            "Formazione sulle SOP per il personale di terra: check-in, imbarco, gestione bagagli e coordinamento con i gate.",
          duration: "8 ore",
          level: "Base",
          icon: "sap-icon://process",
          category: "Operazioni"
        }
      ] as Course[]
    });

    this.getView()?.setModel(oCoursesModel, "courses");

    // Model per i dati del corso selezionato (usato dalla dialog)
    this.getView()?.setModel(new JSONModel({}), "selectedCourse");
  }

  /**
   * Gestore del pulsante "Registra": determina il corso dalla card
   * premuta, aggiorna il model selectedCourse e apre la dialog.
   */
  public async onRegisterPress(oEvent: UI5Event): Promise<void> {
    const oSource = oEvent.getSource() as Button;
    const sButtonId = oSource.getId().split("--").pop() ?? "";
    const iCourseIndex = BUTTON_COURSE_MAP[sButtonId] ?? 0;

    // Recupera il corso selezionato e lo imposta nel model
    const oCoursesModel = this.getView()?.getModel("courses") as JSONModel;
    const oCourse = (oCoursesModel.getProperty("/items") as Course[])[iCourseIndex];
    (this.getView()?.getModel("selectedCourse") as JSONModel).setData(oCourse);

    // Apertura lazy-load della dialog
    const oDialog = await this._getDialog();
    oDialog.open();
  }

  /**
   * Gestore del pulsante "Conferma": valida il form e,
   * se corretto, chiude la dialog e mostra il messaggio di successo.
   */
  public onConfirmPress(): void {
    if (!this._validateForm()) {
      MessageBox.error(this.getText("msg_validationError"));
      return;
    }

    // Popup di warning prima di completare la registrazione
    MessageBox.warning(this.getText("msg_confirmRegistration"), {
      actions: [MessageBox.Action.OK, MessageBox.Action.CANCEL],
      emphasizedAction: MessageBox.Action.OK,
      onClose: (sAction: string | null) => {
        if (sAction === MessageBox.Action.OK) {
          this._oDialog?.close();
          this._resetForm();
          MessageBox.success(this.getText("msg_registrationSuccess"));
        }
      }
    });
  }

  /**
   * Gestore del pulsante "Annulla": chiude la dialog e resetta il form.
   */
  public onCancelPress(): void {
    this._oDialog?.close();
    this._resetForm();
  }

  // ─── Metodi privati ──────────────────────────────────────────────

  /**
   * Carica il fragment della dialog al primo utilizzo (lazy-load)
   * e lo aggiunge come dipendente della view.
   */
  private async _getDialog(): Promise<Dialog> {
    if (!this._oDialog) {
      const oView = this.getView() as View;
      this._oDialog = (await Fragment.load({
        id: oView.getId(),
        name: "egyptaircoursemanager.view.fragment.RegistrationDialog",
        controller: this
      })) as Dialog;

      // Collega il model i18n e selectedCourse anche alla dialog
      this._oDialog.setModel(oView.getModel("i18n"), "i18n");
      this._oDialog.setModel(oView.getModel("selectedCourse"), "selectedCourse");

      oView.addDependent(this._oDialog);
    }

    return this._oDialog;
  }

  /**
   * Verifica che tutti i campi obbligatori del form siano compilati.
   * Imposta ValueState="Error" sui campi vuoti e "None" su quelli validi.
   * Restituisce true se il form è valido.
   */
  private _validateForm(): boolean {
    const oView = this.getView();
    let bValid = true;

    FORM_FIELD_IDS.forEach((sId) => {
      const oInput = oView?.byId(sId) as Input | undefined;
      if (!oInput) return;

      const sValue = oInput.getValue().trim();
      if (!sValue) {
        oInput.setValueState("Error");
        bValid = false;
      } else {
        oInput.setValueState("None");
      }
    });

    return bValid;
  }

  /**
   * Azzera i valori e gli stati di validazione di tutti i campi del form.
   */
  private _resetForm(): void {
    const oView = this.getView();

    FORM_FIELD_IDS.forEach((sId) => {
      const oInput = oView?.byId(sId) as Input | undefined;
      if (!oInput) return;
      oInput.setValue("");
      oInput.setValueState("None");
    });
  }
}
